import { test, expect } from "@playwright/test";

// #646: the tutorial fits small screens, and practice leaves the controls free.

for (const [width, height, touch] of [
  [360, 640, true],
  [740, 360, true],
  [1280, 800, false],
] as const) {
  test.describe(`${width}x${height}`, () => {
    test.use({
      viewport: { width, height },
      hasTouch: touch,
      isMobile: touch,
      actionTimeout: 10_000,
    });

    test("tutorial fits and practice works", async ({ page }, testInfo) => {
      test.setTimeout(90_000);
      await page.goto("/solo");
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible({ timeout: 30_000 });

      for (let step = 1; step <= 5; step++) {
        await expect(dialog).toContainText(`Step ${step} of 5`);
        // Every button is on screen without scrolling the page.
        for (const button of await dialog.getByRole("button").all()) {
          await expect(button).toBeInViewport({ ratio: 1 });
        }
        if (step === 2) {
          await page.screenshot({ path: testInfo.outputPath("tutorial.png") });
        }
        if (step < 5) await dialog.getByText("Next").click();
      }
      await dialog.getByText("Practice first").click();

      const card = page.getByRole("region", { name: "Practice the controls" });
      await expect(card).toBeVisible();
      await page.screenshot({ path: testInfo.outputPath("practice.png") });
      if (touch) {
        const box = (await card.boundingBox())!;
        for (const id of ["Fire", "Jump", "Sprint"]) {
          const control = (await page
            .locator(`#mobile-action-button-${id}`)
            .boundingBox())!;
          const apart =
            control.y >= box.y + box.height ||
            control.x >= box.x + box.width ||
            control.x + control.width <= box.x;
          expect(apart, `${id} is covered by the practice card`).toBe(true);
          await page.touchscreen.tap(
            control.x + control.width / 2,
            control.y + control.height / 2,
          );
          await expect(card).toContainText(`✅ ${id}`);
        }
      } else {
        await page.keyboard.press("w");
        await expect(card).toContainText("✅ Move");
      }
    });
  });
}
