import { chromium } from "@playwright/test";
import { writeFile, mkdir } from "node:fs/promises";
await mkdir("reports", { recursive: true });
const backend = process.env.MELO_GPU || "swiftshader";
const browser = await chromium.launch({
  args: [`--use-angle=${backend}`, "--enable-webgl"],
});
const results = [];
try {
  for (const mobile of process.env.MELO_BENCH_PROFILE === "mobile"
    ? [true]
    : [true, false]) {
    const context = await browser.newContext({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1280, height: 850 },
      deviceScaleFactor: mobile ? 2 : 1,
      isMobile: mobile,
      hasTouch: mobile,
      serviceWorkers: "block",
    });
    const page = await context.newPage(),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    if (mobile) {
      const cdp = await context.newCDPSession(page);
      await cdp.send("Network.enable");
      await cdp.send("Network.emulateNetworkConditions", {
        offline: false,
        latency: 80,
        downloadThroughput: 9e6 / 8,
        uploadThroughput: 1.5e6 / 8,
      });
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    }
    const started = Date.now();
    await page.goto("http://127.0.0.1:4173/", {
      waitUntil: "domcontentloaded",
    });
    await page.waitForSelector("canvas", { timeout: 10000 });
    await page.waitForFunction(
      () =>
        document.querySelector("canvas").meloCharacter.status === "ready",
      null,
      { timeout: 60000 },
    );
    const readyMs = Date.now() - started;
    const renderer = await page.locator("canvas").evaluate((canvas) => {
      const gl = canvas.getContext("webgl2"),
        ext = gl.getExtension("WEBGL_debug_renderer_info");
      return ext
        ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
        : gl.getParameter(gl.RENDERER);
    });
    await page.locator('[data-page="theory"]').last().click();
    await page.locator('[data-mode="classic"]').click();
    await page.locator('[data-page="home"]').first().click();
    await page.locator("#start").click();
    await page.waitForSelector("#note", {timeout:60000});
    await page.waitForFunction(()=>document.querySelector('canvas').meloScene.status==='ready' && document.querySelector('canvas').meloScene.metrics?.guest?.status==='ready',null,{timeout:30000});
    await page.evaluate(() => {
      let lane = 1;
      window.__nightSolver = setInterval(() => {
        const n = document.querySelector("#note")?.textContent;
        if (!n) return;
        const a = ["C", "D", "E", "F", "G", "A", "B"].indexOf(n) + 1,
          o =
            document
              .querySelector("#gate-options")
              ?.textContent.split(",")
              .map(Number) || [],
          target = o.indexOf(a);
        if (target < 0) return;
        while (lane !== target) {
          window.dispatchEvent(
            new KeyboardEvent("keydown", {
              key: lane < target ? "ArrowRight" : "ArrowLeft",
              cancelable: true,
            }),
          );
          lane += lane < target ? 1 : -1;
        }
      }, 60);
    });
    const data = await page.evaluate(
      (sampleMs) =>
        new Promise((resolve) => {
          const times = [],
            stats = [];
          let last = performance.now(),
            start = last;
          const frame = (now) => {
            times.push(now - last);
            last = now;
            if (times.length % 60 === 0)
              stats.push(document.querySelector("canvas").meloScene);
            if (now - start < sampleMs) {
              requestAnimationFrame(frame);
              return;
            }
            clearInterval(window.__nightSolver);
            times.shift();
            const sorted = [...times].sort((a, b) => a - b);
            resolve({
              fps: (1000 * times.length) / times.reduce((a, b) => a + b, 0),
              p95Ms: sorted[Math.floor(sorted.length * 0.95)],
              sampleMs: now - start,
              stats,
              final: document.querySelector("canvas").meloScene,
              score: document.querySelector("#score")?.textContent,
              studioRequests: performance
                .getEntriesByType("resource")
                .filter((r) => r.name.endsWith("/melo-studio.glb"))
                .map((r) => ({
                  duration: r.duration,
                  bytes: r.decodedBodySize,
                })),
            });
          };
          requestAnimationFrame(frame);
        }),
      mobile ? 20000 : 12000,
    );
    await page.screenshot({
      path: `reports/night-alley-${mobile ? "mobile" : "desktop"}-benchmark.png`,
    });
    const result = {
      profile: mobile
        ? "mobile-emulation-9Mbps-80ms-CPU4x"
        : `desktop-${backend}-WebGL`,
      readyMs,
      renderer,
      ...data,
      errors,
    };
    results.push(result);
    console.log(
      JSON.stringify({
        profile: result.profile,
        renderer,
        readyMs,
        fps: data.fps,
        p95Ms: data.p95Ms,
        drawCalls: data.final.drawCalls,
        triangles: data.final.triangles,
        pixelRatio: data.final.pixelRatio,
        score: data.score,
        studioRequests: data.studioRequests,
        errors,
      }),
    );
    await context.close();
  }
} finally {
  await browser.close();
}
await writeFile(
  `reports/night-alley-${backend}-benchmark.json`,
  JSON.stringify(
    {
      environment: `Desktop Chromium ${backend}, not physical iPhone. DPR2 mobile profile, adaptive rendering enabled. Samples20s mobile and12s desktop.`,
      results,
    },
    null,
    2,
  ) + "\n",
);
