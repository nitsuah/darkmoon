import { test, expect, type Page } from "@playwright/test";

// Geometry of the touch controls at the sizes in #645, in the mode menu and in a
// match (where the HUD is up). Screenshots are written to the test output.

type Insets = { top: number; bottom: number; left: number; right: number };
type Box = {
  name: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
};

const NONE: Insets = { top: 0, bottom: 0, left: 0, right: 0 };
const PORTRAIT: Insets = { top: 47, bottom: 34, left: 0, right: 0 };
const LANDSCAPE: Insets = { top: 0, bottom: 21, left: 47, right: 47 };

const VIEWPORTS: [width: number, height: number, insets: Insets][] = [
  [360, 800, NONE],
  [390, 844, NONE],
  [390, 844, PORTRAIT],
  // Browser toolbars showing
  [390, 664, NONE],
  [844, 390, NONE],
  [844, 390, LANDSCAPE],
  [740, 360, NONE],
  [667, 375, NONE],
  [667, 320, NONE],
];

/** Bounding box of an element and any visible labels inside it. */
const boxes = (page: Page, targets: [string, string][]): Promise<Box[]> =>
  page.evaluate((list) => {
    return list.flatMap(([name, selector]) => {
      const el = document.querySelector(selector);
      if (!el) return [];
      const rects = [
        el,
        ...el.querySelectorAll(".joystick-base, .joystick-label"),
      ]
        .map((node) => node.getBoundingClientRect())
        .filter((r) => r.width > 0 && r.height > 0);
      if (rects.length === 0) return [];
      return [
        {
          name,
          left: Math.min(...rects.map((r) => r.left)),
          top: Math.min(...rects.map((r) => r.top)),
          right: Math.max(...rects.map((r) => r.right)),
          bottom: Math.max(...rects.map((r) => r.bottom)),
        },
      ];
    });
  }, targets);

const CONTROLS: [string, string][] = [
  ["move", ".joystick-container.left"],
  ["aim", ".joystick-container.right"],
  ["fire", "#mobile-action-button-Fire"],
  ["jump", "#mobile-action-button-Jump"],
  ["sprint", "#mobile-action-button-Sprint"],
  ["utility", 'button[title="Open Utilities"]'],
];

const HUD: [string, string][] = [
  ["mode menu", '[data-testid="mode-menu"]'],
  ["status panel", '[data-testid="status-panel"]'],
  ["minimap", '[data-testid="minimap"]'],
  ["bottom HUD", '[data-testid="bottom-hud"]'],
  ["message", ".notification"],
];

const overlap = (a: Box, b: Box) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

async function checkLayout(
  page: Page,
  width: number,
  height: number,
  insets: Insets,
) {
  const controls = await boxes(page, CONTROLS);
  expect(controls.map((c) => c.name)).toEqual(CONTROLS.map(([name]) => name));
  const hud = await boxes(page, HUD);
  expect(hud.length).toBeGreaterThan(0);

  const problems: string[] = [];
  // The middle of the screen, where the player aims.
  const aim: Box = {
    name: "aim area",
    left: width * 0.4,
    right: width * 0.6,
    top: height * 0.4,
    bottom: height * 0.6,
  };
  controls.forEach((a, i) => {
    if (
      a.left < insets.left ||
      a.top < insets.top ||
      a.right > width - insets.right ||
      a.bottom > height - insets.bottom
    ) {
      problems.push(`${a.name} leaves the safe area`);
    }
    if (a.right - a.left < 44 || a.bottom - a.top < 44) {
      problems.push(`${a.name} is smaller than 44px`);
    }
    for (const b of [...controls.slice(i + 1), ...hud, aim]) {
      if (overlap(a, b)) problems.push(`${a.name} overlaps ${b.name}`);
    }
  });
  expect(problems, JSON.stringify({ controls, hud })).toEqual([]);
}

for (const [width, height, insets] of VIEWPORTS) {
  const notched = insets !== NONE ? " with safe-area insets" : "";

  test.describe(`touch layout ${width}x${height}${notched}`, () => {
    test.use({
      viewport: { width, height },
      hasTouch: true,
      isMobile: true,
    });

    test("controls stay on screen and apart", async ({ page }, testInfo) => {
      test.setTimeout(120_000);
      await page.addInitScript(() =>
        window.localStorage.setItem("darkmoon-tutorial-complete", "true"),
      );
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets });
      await page.goto("/solo");

      const menu = page.getByTestId("mode-menu");
      await expect(menu).toBeVisible({ timeout: 30_000 });
      // The first load can reload once while the dev server prepares packages.
      await expect(page.locator("#mobile-action-button-Sprint")).toBeVisible({
        timeout: 30_000,
      });
      await checkLayout(page, width, height, insets);
      await page.screenshot({ path: testInfo.outputPath("menu.png") });

      // The menu scrolls where it is too tall; its last entry is still usable.
      await menu
        .getByRole("button", { name: /🏠/ })
        .click({ trial: true, timeout: 10_000 });

      // Deathmatch; the compact landscape menu shows icons only.
      await menu.getByRole("button", { name: /💀|🔫/ }).click();
      await expect(page.getByTestId("status-panel")).toBeVisible();
      await checkLayout(page, width, height, insets);
      await page.screenshot({ path: testInfo.outputPath("match.png") });
    });
  });
}
