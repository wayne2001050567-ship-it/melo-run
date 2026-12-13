import { test, expect } from "@playwright/test";
async function start(page) {
  await page.goto("/");
  await page.locator('[data-page="theory"]').last().click();
  await page.locator('[data-mode="classic"]').click();
  await page.locator('[data-page="home"]').first().click();
  await page.locator("#start").click();
  await expect(page.locator("#note")).toBeVisible();
}
async function swipe(page, from, to, id = 1) {
  await page.locator("#world").dispatchEvent("pointerdown", {
    pointerId: id,
    isPrimary: true,
    pointerType: "touch",
    clientX: from,
    clientY: 620,
  });
  await page.locator("#world").dispatchEvent("pointermove", {
    pointerId: id,
    isPrimary: true,
    pointerType: "touch",
    clientX: to,
    clientY: 622,
  });
  await page.locator("#world").dispatchEvent("pointerup", {
    pointerId: id,
    isPrimary: true,
    pointerType: "touch",
    clientX: to,
    clientY: 622,
  });
}
test("手機首頁、調性模式、音效設定與重載", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.locator("#start")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.locator('[data-page="theory"]').last().click();
  await page.locator('[data-value="mixed"]').click();
  await page.locator('[data-key="G"]').click();
  await expect(page.locator('[data-key="G"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.locator('[data-page="home"]').first().click();
  await page.locator('[data-page="settings"]').click();
  await page.locator("#sound").click();
  await page.reload();
  await page.locator('[data-page="settings"]').click();
  await expect(page.locator("#sound")).toContainText("關閉");
  await page.locator('[data-page="home"]').first().click();
  await page.locator('[data-page="theory"]').last().click();
  await expect(page.locator('[data-key="G"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.screenshot({ path: "test-results/mobile-home.png" });
  expect(errors).toEqual([]);
});
test("鍵盤答題、分數金幣、暫停恢復、結束與重玩", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await start(page);
  const note = await page.locator("#note").textContent();
  const degree = ["C", "D", "E", "F", "G", "A", "B"].indexOf(note) + 1;
  const options = (await page.locator("#gate-options").textContent())
    .split(",")
    .map(Number);
  const target = options.indexOf(degree);
  if (target !== 1)
    await page.keyboard.press(target === 0 ? "ArrowLeft" : "ArrowRight");
  await page.waitForTimeout(250);
  await page.locator("#pause").click();
  const before = await page.locator("#timer").getAttribute("style");
  await page.waitForTimeout(400);
  expect(await page.locator("#timer").getAttribute("style")).toBe(before);
  await page.locator("#resume").click();
  await expect(page.locator("#score")).toHaveText("100", { timeout: 6000 });
  await expect(page.locator("#coins")).toHaveText(/^[5-9]$/);
  await page.screenshot({ path: "test-results/mobile-play.png" });
  await page.locator("#pause").click();
  await page.locator("#restart").click();
  await expect(page.locator("#score")).toHaveText("0");
  const n = await page.locator("#note").textContent();
  const d = ["C", "D", "E", "F", "G", "A", "B"].indexOf(n) + 1;
  const o = (await page.locator("#gate-options").textContent())
    .split(",")
    .map(Number);
  const wrong = o.findIndex((v) => v !== d);
  if (wrong !== 1)
    await page.keyboard.press(wrong === 0 ? "ArrowLeft" : "ArrowRight");
  await expect(page.locator("#again")).toBeVisible({ timeout: 6000 });
  await expect(page.locator(".review")).toContainText("你的答案");
  await page.locator("#again").click();
  await expect(page.locator("#score")).toHaveText("0");
  expect(errors).toEqual([]);
});
test("快速連續滑動、背景暫停與窄螢幕", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await start(page);
  await swipe(page, 220, 100);
  await swipe(page, 220, 100, 2);
  await page.waitForTimeout(230);
  await page.screenshot({ path: "test-results/mobile-narrow.png" });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(page.locator("#resume")).toBeVisible();
  await page.locator("#home").click();
  await expect(page.locator("#start")).toBeVisible();
});
test("PWA 安裝資訊、service worker 與離線重新載入", async ({
  page,
  context,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("requestfailed", (request) =>
    errors.push(`${request.url()}: ${request.failure()?.errorText}`),
  );
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  const manifest = await page
    .locator('link[rel="manifest"]')
    .getAttribute("href");
  expect(manifest).toBeTruthy();
  await context.setOffline(true);
  await page.reload();
  await expect
    .poll(() => page.locator("#start").count(), {
      message: JSON.stringify(errors),
    })
    .toBe(1);
  await expect(page.locator("#start")).toBeVisible();
  await page.locator("#start").click();
  await expect(page.locator("#note")).toBeVisible();
  await context.setOffline(false);
});


test("調性通關明暗、狀態文字與舊紀錄重載", async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('melo-run.player.v1')) return;
    localStorage.setItem('melo-run.player.v1', JSON.stringify({version: 1, records: {'classic:C': 10000}}));
  });
  await page.goto('/');
  await page.locator('[data-page="theory"]').last().click();
  const cleared = page.locator('[data-key="C"]');
  const pending = page.locator('[data-key="D"]');
  await expect(cleared).toHaveClass(/key-cleared/);
  await expect(cleared).toHaveAttribute('aria-label', /已通關/);
  await expect(cleared).toHaveCSS('opacity', '1');
  await expect(pending).toHaveClass(/key-uncleared/);
  await expect(pending).toHaveCSS('opacity', '0.5');
  await pending.click();
  await expect(pending).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await page.locator('[data-page="theory"]').last().click();
  await expect(cleared).toHaveClass(/key-cleared/);
});


test("選調即顯示七級音名，含升降記號與窄螢幕", async ({ page }) => {
  await page.setViewportSize({width:320,height:568});
  await page.goto('/');
  await page.locator('[data-page="theory"]').last().click();
  const scales = {
    C:['C','D','E','F','G','A','B'],
    D:['D','E','F♯','G','A','B','C♯'],
    Db:['D♭','E♭','F','G♭','A♭','B♭','C'],
    'F#':['F♯','G♯','A♯','B','C♯','D♯','E♯'],
  };
  await expect(page.locator('.scale-preview thead th')).toHaveText(['大調','1 級','2 級','3 級','4 級','5 級','6 級','7 級']);
  for(const [key,notes] of Object.entries(scales)) {
    await page.locator(`[data-key="${key}"]`).click();
    await expect(page.locator('.scale-preview tbody tr')).toHaveCount(1);
    await expect(page.locator(`[data-scale="${key}"] td`)).toHaveText(notes);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.locator('.scale-preview').evaluate(el=>el.scrollIntoView({block:'center'}));
  const preview=await page.locator('.scale-preview').boundingBox();
  const nav=await page.locator('.lobby-nav').boundingBox();
  expect(preview.y+preview.height).toBeLessThan(nav.y);
  await page.locator('.scale-preview').screenshot({path:'reports/scale-preview-mobile.png'});
  await page.reload();
  await page.locator('[data-page="theory"]').last().click();
  await expect(page.locator('[data-scale="F#"] td')).toHaveText(scales['F#']);
});

test("混合與十二大調列出本次挑戰的音階", async ({page}) => {
  await page.goto('/');
  await page.locator('[data-page="theory"]').last().click();
  await page.locator('[data-value="mixed"]').click();
  await page.locator('[data-key="G"]').click();
  await expect(page.locator('.scale-preview tbody th')).toHaveText(['C','G']);
  await expect(page.locator('[data-scale="G"] td')).toHaveText(['G','A','B','C','D','E','F♯']);
  await page.locator('[data-key="C"]').click();
  await expect(page.locator('.scale-preview tbody th')).toHaveText(['G']);
  await page.locator('[data-value="all"]').click();
  await expect(page.locator('.scale-preview tbody tr')).toHaveCount(12);
  await expect(page.locator('.scale-preview tbody td')).toHaveCount(84);
  await page.locator('[data-value="single"]').click();
  await expect(page.locator('.scale-preview tbody th')).toHaveText(['G']);
});
