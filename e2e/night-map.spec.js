import { test, expect } from "@playwright/test";
test.use({serviceWorkers:"block"});
test("夜巷載入、跑道淨空、批次固定、放大角色及原功能", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.locator("#start").click();
  await expect
    .poll(() => page.locator("canvas").evaluate((c) => c.meloScene.status), {
      timeout: 25000,
    })
    .toBe("ready");
  const initial = await page
    .locator("canvas")
    .evaluate((c) => c.meloScene.metrics);
  expect(initial.studioCount).toBe(2);
  expect(
    initial.studioBounds.every((b) => b.innerEdge > 3.5 && b.minY >= 0),
  ).toBe(true);
  await expect(page.locator("#note")).toBeVisible({timeout:15000});
  await page.waitForTimeout(250);
  expect(await page.locator("canvas").evaluate((c) => c.meloScene.night)).toBe(
    true,
  );
  expect(
    await page.locator("canvas").evaluate((c) => c.meloCharacter.renderScale),
  ).toBe(1.35);
  expect(
    await page.locator("canvas").evaluate((c) => c.meloScene.drawCalls),
  ).toBeLessThan(60);
  await page.screenshot({ path: "test-results/night-alley-mobile.png" });
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(200);
  await page.screenshot({ path: "test-results/night-alley-right.png" });
  await page.locator("#pause").click();
  await page.locator("#home").click();
  await expect
    .poll(() =>
      page.locator("canvas").evaluate((c) => c.meloCharacter.renderScale),
    )
    .toBe(1);
  expect(
    await page.locator("canvas").evaluate((c) => c.meloScene.metrics.instances),
  ).toBe(initial.instances);
  expect(errors).toEqual([]);
});
test("工作室失敗使用原城市地圖，仍可開始答題", async ({ page }) => {
  await page.route("**/models/melo-studio.glb", (route) => route.abort());
  await page.goto("/");
  await page.locator("#start").click();
  await expect
    .poll(() => page.locator("canvas").evaluate((c) => c.meloScene.status))
    .toBe("fallback");
  await expect(page.locator("#note")).toBeVisible({timeout:15000});
  expect(await page.locator("canvas").evaluate((c) => c.meloScene.night)).toBe(
    false,
  );
});
