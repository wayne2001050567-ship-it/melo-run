import { test, expect } from "@playwright/test";
test("奶蛙模型載入、奔跑、暫停、重開與離線", async ({ page, context }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect
    .poll(
      () =>
        page
          .locator("canvas")
          .first()
          .evaluate((c) => c.meloCharacter?.status),
      { timeout: 20000 },
    )
    .toBe("ready");
  const metrics = await page
    .locator("canvas")
    .first()
    .evaluate((c) => c.meloCharacter.metrics);
  expect(metrics.animation).toBe("Running");
  expect(metrics.joints).toBe(42);
  expect(metrics.triangles).toBe(10464);
  await page.locator("#start").click();
  await expect(page.locator("#note")).toBeVisible({timeout:15000});
  await page.waitForTimeout(300);
  const before = await page
    .locator("canvas")
    .first()
    .evaluate((c) => c.meloCharacter.animationTime);
  await page.waitForTimeout(200);
  const after = await page
    .locator("canvas")
    .first()
    .evaluate((c) => c.meloCharacter.animationTime);
  expect(after).not.toBe(before);
  await page.screenshot({ path: "test-results/milk-frog-running.png" });
  await page.locator("#pause").click();
  const paused = await page
    .locator("canvas")
    .first()
    .evaluate((c) => c.meloCharacter.animationTime);
  await page.waitForTimeout(250);
  expect(
    await page
      .locator("canvas")
      .first()
      .evaluate((c) => c.meloCharacter.animationTime),
  ).toBe(paused);
  await page.locator("#restart").click();
  await expect(page.locator("#score")).toHaveText("0");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  // Wait for async GLB texture decoding before cutting the network. A load
  // event alone does not mean the character has finished loading in WebKit.
  await expect.poll(() => page.locator("canvas").evaluate(c => c.meloCharacter?.status), {timeout:20000}).toBe("ready");
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect
    .poll(
      () =>
        page
          .locator("canvas")
          .first()
          .evaluate((c) => c.meloCharacter?.status),
      { timeout: 20000 },
    )
    .toBe("ready");
  await page.locator("#start").click();
  await expect(page.locator("#note")).toBeVisible();
  await expect
    .poll(
      () =>
        page
          .locator("canvas")
          .first()
          .evaluate((c) => c.meloScene.status),
      { timeout: 20000 },
    )
    .toBe("ready");
  await expect
    .poll(() =>
      page
        .locator("canvas")
        .first()
        .evaluate((c) => c.meloScene.night),
    )
    .toBe(true);
  await context.setOffline(false);
  expect(errors).toEqual([]);
});

test.describe("下載失敗備援",()=>{
 test.use({serviceWorkers:"block"});
 test("模型下載失敗仍可使用幾何角色遊玩", async ({ page }) => {
  await page.route("**/models/sunny-wobble.glb", (route) => route.abort());
  await page.goto("/");
  await expect
    .poll(() =>
      page
        .locator("canvas")
        .first()
        .evaluate((c) => c.meloCharacter?.status),
    )
    .toBe("fallback");
  await page.locator("#start").click();
  await expect(page.locator("#note")).toBeVisible();
});

});
