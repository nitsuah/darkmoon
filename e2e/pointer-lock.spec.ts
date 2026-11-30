import { test, expect } from "@playwright/test";

test("desktop pointer lock acquisition and browser release update app input state", async ({ page }) => {
  test.setTimeout(60000);

  await page.addInitScript(() => {
    window.localStorage.setItem("darkmoon-tutorial-complete", "true");
  });
  await page.goto("/solo");

  const canvas = page.locator("canvas").first();
  await expect(canvas).toBeVisible({ timeout: 10000 });
  await expect.poll(() => page.evaluate(() => Boolean(window.__darkmoonTest))).toBe(true);

  const appPointerLocked = () =>
    page.evaluate(() => window.__darkmoonTest?.getPointerLocked() ?? false);
  const browserPointerLocked = () =>
    page.evaluate(() => document.pointerLockElement === document.querySelector("canvas"));

  try {
    await canvas.click();
    await expect.poll(browserPointerLocked, { timeout: 10000 }).toBe(true);
    await expect.poll(appPointerLocked, { timeout: 5000 }).toBe(true);

    // Trigger the browser release event directly; Escape handling varies in headless Chromium.
    await page.evaluate(async () => {
      if (document.pointerLockElement) await document.exitPointerLock();
    });
    await expect.poll(browserPointerLocked, { timeout: 10000 }).toBe(false);
    await expect.poll(appPointerLocked, { timeout: 5000 }).toBe(false);
  } finally {
    await page.evaluate(() => {
      if (document.pointerLockElement) document.exitPointerLock();
    });
  }
});
