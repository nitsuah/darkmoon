import { test, expect, type Locator, type Page } from "@playwright/test";

// #648: the state a player needs, and the pause and results dialogs, on small
// screens. The geometry of the HUD itself is in mobile-layout.spec.ts.

/**
 * A real touch on an element that must be the topmost thing at its centre.
 * locator.tap() is not used: on this branch any mouse press, the ones a touch
 * emulates included, can capture the pointer, which upsets its hit check.
 */
async function touch(page: Page, target: Locator) {
  await expect(target).toBeVisible();
  await reachable(page, target);
  await expect
    .poll(() =>
      target.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const top = document.elementFromPoint(
          r.x + r.width / 2,
          r.y + r.height / 2,
        );
        return el.contains(top);
      }),
    )
    .toBe(true);
  // The utility drawer slides in: wait until the element stops moving.
  let box = (await target.boundingBox())!;
  await expect(async () => {
    const before = box;
    await page.waitForTimeout(150);
    box = (await target.boundingBox())!;
    expect(box).toEqual(before);
  }).toPass();
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
}

const isOnTop = (target: Locator) =>
  target.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return el.contains(
      document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
    );
  });

/** Nothing covers the element, after swiping as a player would to reach it. */
async function reachable(page: Page, target: Locator) {
  const cdp = await page.context().newCDPSession(page);
  const { width, height } = page.viewportSize()!;
  await expect(async () => {
    if (!(await isOnTop(target))) {
      const box = (await target.boundingBox())!;
      await cdp.send("Input.synthesizeScrollGesture", {
        x: width / 2,
        y: height / 2,
        yDistance: box.y > height / 2 ? -100 : 100,
        gestureSourceType: "touch",
      });
    }
    expect(await isOnTop(target)).toBe(true);
  }).toPass({ timeout: 20_000 });
  await cdp.detach();
}

for (const [width, height] of [
  [360, 640],
  [740, 360],
  [844, 390],
]) {
  test.describe(`${width}x${height}`, () => {
    test.use({
      viewport: { width, height },
      hasTouch: true,
      isMobile: true,
      actionTimeout: 20_000,
    });

    test("status, pause and results fit", async ({ page }, testInfo) => {
      test.setTimeout(150_000);
      await page.addInitScript(() =>
        window.localStorage.setItem("darkmoon-tutorial-complete", "true"),
      );
      await page.goto("/solo");

      const status = page.getByTestId("status-panel");
      // Retried: the first load can reload once while the dev server prepares.
      await expect(async () => {
        if (!(await status.isVisible())) {
          await page
            .getByTestId("mode-menu")
            .getByRole("button", { name: /💀|🔫/ })
            .click({ timeout: 10_000 });
        }
        await expect(status).toBeVisible({ timeout: 10_000 });
      }).toPass({ timeout: 90_000 });

      // The compact panel stands in for the bottom HUD.
      if (width <= 768 && width > height) {
        await expect(page.getByTestId("compact-status")).toContainText(
          /❤️ \d+.*💀 \d+ \/ 10/s,
        );
      }

      // The closed utility drawer takes no taps beside its button (#648).
      const menu = (await page.getByTitle("Open Utilities").boundingBox())!;
      await expect
        .poll(() =>
          page.evaluate(
            ([x, y]) => document.elementFromPoint(x, y)?.tagName,
            [menu.x - 60, menu.y + menu.height / 2],
          ),
        )
        .toBe("CANVAS");

      await touch(page, page.getByTitle("Open Utilities"));
      await touch(page, page.getByTitle("Pause"));
      await expect(page.getByTestId("pause-scores")).toBeVisible();
      await page.screenshot({ path: testInfo.outputPath("pause.png") });
      for (const name of [/Restart/, /Quit to Menu/, /Resume/]) {
        await reachable(page, page.getByRole("button", { name }));
      }
      await touch(page, page.getByRole("button", { name: /Resume/ }));

      await touch(page, status.getByRole("button", { name: /⏹/ }));
      const again = page.getByRole("button", { name: /Again/ });
      await expect(again).toBeVisible();
      await page.screenshot({ path: testInfo.outputPath("results.png") });
      await reachable(page, page.getByRole("button", { name: /Main Menu/ }));
      await reachable(page, again);
    });
  });
}
