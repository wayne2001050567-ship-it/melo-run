import { chromium } from "@playwright/test";
import { writeFile, copyFile, rm } from "node:fs/promises";
const base = process.env.MELO_BENCH_URL || "http://127.0.0.1:4173";
await copyFile(
  "assets/models/original/sunny-wobble-original.glb",
  "dist/benchmark-original.glb",
);
const browser = await chromium.launch({
  args: ["--use-angle=swiftshader", "--enable-webgl"],
});
const results = [];
try {
  for (const profile of [
    { name: "original-mobile-emulation", original: true, mobile: true },
    { name: "optimized-mobile-emulation", mobile: true },
    { name: "optimized-desktop", mobile: false },
  ]) {
    const context = await browser.newContext({
      viewport: profile.mobile
        ? { width: 390, height: 844 }
        : { width: 1440, height: 900 },
      deviceScaleFactor: profile.mobile ? 2 : 1,
      isMobile: profile.mobile,
      hasTouch: profile.mobile,
      serviceWorkers: "block",
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const cdp = await context.newCDPSession(page);
    if (profile.mobile) {
      await cdp.send("Network.enable");
      await cdp.send("Network.emulateNetworkConditions", {
        offline: false,
        latency: 80,
        downloadThroughput: 9_000_000 / 8,
        uploadThroughput: 1_500_000 / 8,
      });
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    }
    if (profile.original)
      await page.route("**/models/sunny-wobble.glb", (route) =>
        route.continue({ url: base + "/benchmark-original.glb" }),
      );
    const start = Date.now();
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(
      () => document.querySelector("canvas")?.meloCharacter?.status === "ready",
      null,
      { timeout: 60000 },
    );
    const readyMs = Date.now() - start;
    await page.locator('[data-page="theory"]').last().click();
    await page.locator('[data-mode="classic"]').click();
    await page.locator('[data-page="home"]').first().click();
    await page.locator("#start").click();
    await page.evaluate(() => {
      let lane = 1;
      window.__benchInput = setInterval(() => {
        const note = document.querySelector("#note")?.textContent;
        if (!note) return;
        const answer = ["C", "D", "E", "F", "G", "A", "B"].indexOf(note) + 1;
        const options =
          document
            .querySelector("#gate-options")
            ?.textContent.split(",")
            .map(Number) || [];
        const target = options.indexOf(answer);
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
    const timing = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const times = [];
          let last = performance.now();
          const start = last;
          const tick = (now) => {
            times.push(now - last);
            last = now;
            if (now - start < 6000) {
              requestAnimationFrame(tick);
              return;
            }
            clearInterval(window.__benchInput);
            times.shift();
            const sorted = [...times].sort((a, b) => a - b);
            resolve({
              fps: 1000 / (times.reduce((a, b) => a + b, 0) / times.length),
              frameP50Ms: sorted[Math.floor(sorted.length * 0.5)],
              frameP95Ms: sorted[Math.floor(sorted.length * 0.95)],
              frames: times.length,
              sampleMs: now - start,
              character: document.querySelector("canvas").meloCharacter,
              resources: performance
                .getEntriesByType("resource")
                .filter((r) => r.name.includes(".glb"))
                .map((r) => ({
                  url: r.name,
                  duration: r.duration,
                  transferSize: r.transferSize,
                  decodedBodySize: r.decodedBodySize,
                })),
            });
          };
          requestAnimationFrame(tick);
        }),
    );
    await page.screenshot({ path: `reports/${profile.name}.png` });
    results.push({ ...profile, readyMs, ...timing, errors });
    console.log(JSON.stringify(results.at(-1)));
    await context.close();
  }
} finally {
  await browser.close();
  await rm("dist/benchmark-original.glb", { force: true });
}
await writeFile(
  "reports/model-benchmark.json",
  JSON.stringify(
    {
      environment:
        "Desktop Chromium, SwiftShader software WebGL. Mobile viewport 390x844, DPR2 capped1.75, 9Mbps/80ms network, 4x CPU throttling. Not an iPhone measurement.",
      browser: browser.version(),
      results,
    },
    null,
    2,
  ) + "\n",
);
