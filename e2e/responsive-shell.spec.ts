import { test, expect, type Page } from "@playwright/test";

// The landing page at phone and desktop sizes, and the match HUD on desktop
// (#652). The phone HUD is covered by mobile-layout.spec.ts.

const named = (page: Page) =>
  page.locator("button, a[href]").evaluateAll((controls) =>
    controls
      .filter(
        (control) =>
          control.getClientRects().length > 0 &&
          !(
            control.getAttribute("aria-label") ||
            control.textContent?.trim() ||
            control.getAttribute("title") ||
            control.querySelector("img[alt]:not([alt=''])")
          ),
      )
      .map((control) => control.outerHTML),
  );

for (const [width, height] of [
  [360, 800],
  [667, 375],
  [1280, 800],
  [1920, 1080],
]) {
  test(`landing page fits ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(page.getByRole("heading").first()).toBeVisible({
      timeout: 30_000,
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      ),
      "sideways scroll",
    ).toBeLessThanOrEqual(0);
    expect(await named(page), "controls without a name").toEqual([]);
  });
}

for (const [width, height] of [
  [1280, 800],
  [1920, 1080],
]) {
  test(`match HUD stays on screen at ${width}x${height}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height });
    await page.addInitScript(() =>
      window.localStorage.setItem("darkmoon-tutorial-complete", "true"),
    );
    await page.goto("/solo");
    const status = page.getByTestId("status-panel");
    // The dev server can reload the page once, which drops back to the menu.
    await expect(async () => {
      if (!(await status.isVisible())) {
        await page
          .getByTestId("mode-menu")
          .getByRole("button", { name: /💀|🔫/ })
          .click({ timeout: 10_000 });
      }
      await expect(status).toBeVisible({ timeout: 10_000 });
    }).toPass({ timeout: 45_000 });

    for (const part of ["status-panel", "minimap", "bottom-hud"]) {
      await expect(page.getByTestId(part)).toBeInViewport({ ratio: 1 });
    }
    expect(await named(page), "controls without a name").toEqual([]);
  });
}
