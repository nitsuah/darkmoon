import { test, expect } from "@playwright/test";

// #647: every lobby control keeps a readable name on compact and desktop screens.

for (const [width, height, touch] of [
  [667, 375, true],
  [844, 390, true],
  [1280, 800, false],
] as const) {
  test.describe(`${width}x${height}`, () => {
    test.use({
      viewport: { width, height },
      hasTouch: touch,
      isMobile: touch,
    });

    test("lobby controls are named and reachable", async ({
      page,
    }, testInfo) => {
      await page.addInitScript(() =>
        window.localStorage.setItem("darkmoon-tutorial-complete", "true"),
      );
      await page.goto("/solo");
      const menu = page.getByTestId("mode-menu");
      await expect(menu).toBeVisible({ timeout: 30_000 });

      const names = [
        /Gallery/,
        /Tag/,
        /Deathmatch/,
        /CTF/,
        /Controls/,
        /Home/i,
      ];
      for (const name of names) {
        const button = menu.getByRole("button", { name }).first();
        await expect(button).toContainText(name);
        // Scrolls the button into the menu and checks nothing covers it.
        await button.click({ trial: true });
      }
      await page.screenshot({ path: testInfo.outputPath("lobby.png") });
    });
  });
}
