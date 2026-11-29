import { test, expect } from "@playwright/test";
test("角色大廳正面展示、待機、遊戲切換與返回", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.locator("#character-name")).toHaveText("奶蛙");
  await expect
    .poll(
      () => page.locator("canvas").evaluate((c) => c.meloCharacter?.status),
      { timeout: 20000 },
    )
    .toBe("ready");
  await expect
    .poll(() =>
      page.locator("canvas").evaluate((c) => c.meloCharacter.activeAnimation),
    )
    .toBe("LobbyIdle");
  expect(
    await page.locator("canvas").evaluate((c) => c.meloCharacter.rotationY),
  ).toBe(0);
  expect(await page.locator("canvas").count()).toBe(1);
  const before = await page
    .locator("canvas")
    .evaluate((c) => c.meloCharacter.animationTime);
  await page.waitForTimeout(180);
  expect(
    await page.locator("canvas").evaluate((c) => c.meloCharacter.animationTime),
  ).not.toBe(before);
  await page.screenshot({ path: "test-results/lobby-mobile.png" });
  await page.locator("#start").click();
  await expect
    .poll(() =>
      page.locator("canvas").evaluate((c) => c.meloCharacter.activeAnimation),
    )
    .toBe("Running");
  expect(
    await page.locator("canvas").evaluate((c) => c.meloCharacter.rotationY),
  ).toBeCloseTo(Math.PI);
  await page.locator("#pause").click();
  await page.locator("#home").click();
  await expect(page.locator("#character-stage")).toBeInViewport();
  await expect
    .poll(() =>
      page.locator("canvas").evaluate((c) => c.meloCharacter.activeAnimation),
    )
    .toBe("LobbyIdle");
  await page.setViewportSize({ width: 320, height: 568 });
  await expect(page.locator("#character-stage")).toBeInViewport();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: "test-results/lobby-narrow.png" });
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.screenshot({ path: "test-results/lobby-desktop.png" });
  expect(errors).toEqual([]);
});
