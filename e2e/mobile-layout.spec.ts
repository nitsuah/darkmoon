import { test, expect, type Page } from "@playwright/test";
import type { DarkmoonTestProbe } from "../src/lib/testProbe";

declare global {
  interface Window {
    __darkmoonTest?: DarkmoonTestProbe;
  }
}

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

// Passing HUD: shown only for a moment, or after something happens.
const PASSING: [string, string][] = [
  ["reload meter", '[data-testid="reload-meter"]'],
  ["kill feed", '[data-testid="kill-feed"]'],
  ["pickup toast", '[data-testid="pickup-toast"]'],
];

/** The middle of the screen, where the player aims. */
const aimArea = (width: number, height: number): Box => ({
  name: "aim area",
  left: width * 0.4,
  right: width * 0.6,
  top: height * 0.4,
  bottom: height * 0.6,
});

/**
 * Kill the bots one after another through the dev-only probe (as
 * kill-score.spec.ts does), so the kill feed fills the way it does in play.
 */
async function killBots(page: Page) {
  // Shots do nothing while the round's spawn protection lasts.
  await expect(page.getByText("PROTECTED")).toBeHidden({ timeout: 30_000 });
  await page.evaluate(() => {
    const probe = window.__darkmoonTest!;
    probe.freezeBots(true);
    probe.disablePickups(true);
    probe.setLoadout("smg");
  });
  await expect
    .poll(
      () => page.evaluate(() => window.__darkmoonTest!.getSnapshot().ammo),
      { timeout: 30_000 },
    )
    .toBe(40);

  const kills = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const probe = window.__darkmoonTest!;
        const at = probe.getSnapshot().position!;
        const ids = probe.getSnapshot().targets.map((t) => t.id);
        const startedAt = performance.now();
        let index = 0;
        let placed = "";
        const tick = () => {
          const snap = probe.getSnapshot();
          const score = snap.score ?? 0;
          const id = ids[index];
          if (
            !id ||
            (snap.ammo ?? 0) <= 1 ||
            performance.now() - startedAt > 45_000
          ) {
            probe.clearAim();
            resolve(score);
            return;
          }
          if (score > index) {
            // Out of the way of the next shot.
            probe.placeTarget(id, { x: at.x + 30, y: at.y, z: at.z + 30 });
            index += 1;
          } else {
            if (placed !== id) {
              // Close enough that touch aim assist (20 degree cone, aimed a
              // unit above the bot) stays out of the way of the probe's aim.
              probe.placeTarget(id, { x: at.x, y: at.y, z: at.z - 1.5 });
              probe.aimAt(id);
              placed = id;
            }
            probe.fire();
          }
          setTimeout(tick, 150);
        };
        tick();
      }),
  );
  expect(kills, "bots killed").toBeGreaterThanOrEqual(1);
}

/**
 * Bring up the kill feed, a pickup toast and (where the game shows it) the
 * reload meter, then check them against everything that stays on screen.
 */
async function checkPassingHud(page: Page, width: number, height: number) {
  // The compact landscape HUD has no kill feed or reload meter.
  const compact = width <= 768 && width > height;
  await killBots(page);

  if (!compact) {
    await page.keyboard.down("r");
    await expect(page.getByTestId("reload-meter")).toBeVisible({
      timeout: 10_000,
    });
    await page.keyboard.up("r");
  }
  // The event WeaponPickups sends; the longest weapon name.
  await page.evaluate(() =>
    window.dispatchEvent(
      new CustomEvent("weapon-pickup", { detail: { weaponId: "rocket" } }),
    ),
  );
  await expect(page.getByTestId("pickup-toast")).toBeVisible();

  const passing = await boxes(page, PASSING);
  const fixed = await boxes(page, [...CONTROLS, ...HUD.slice(0, 4)]);
  expect(passing.map((b) => b.name)).toEqual(
    compact ? ["pickup toast"] : PASSING.map(([name]) => name),
  );
  console.log(
    `${width}x${height} ${JSON.stringify(
      passing.map((b) => [
        b.name,
        ...[b.left, b.top, b.right, b.bottom].map(Math.round),
      ]),
    )}`,
  );

  const problems: string[] = [];
  passing.forEach((a, i) => {
    if (a.left < 0 || a.top < 0 || a.right > width || a.bottom > height) {
      problems.push(`${a.name} leaves the screen`);
    }
    const others = [...passing.slice(i + 1), ...fixed, aimArea(width, height)];
    for (const b of others) {
      if (overlap(a, b)) problems.push(`${a.name} overlaps ${b.name}`);
    }
  });
  // A limited feed shows whole entries only, the newest among them.
  if (!compact) {
    const cut = await page.getByTestId("kill-feed").evaluate((feed) => {
      const box = feed.getBoundingClientRect();
      const entries = [...feed.children].map((entry) => {
        const r = entry.getBoundingClientRect();
        const shown = r.left < box.right - 1;
        const whole = r.top >= box.top - 1 && r.bottom <= box.bottom + 1;
        return { shown, whole };
      });
      return {
        partial: entries.filter((e) => e.shown && !e.whole).length,
        newest: entries.at(-1)!.shown && entries.at(-1)!.whole,
      };
    });
    if (cut.partial) problems.push("kill feed shows a cut entry");
    if (!cut.newest) problems.push("kill feed hides the newest entry");
  }
  expect.soft(problems, JSON.stringify({ passing, fixed })).toEqual([]);
}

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
  const aim = aimArea(width, height);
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

      await checkPassingHud(page, width, height);
      await page.screenshot({ path: testInfo.outputPath("passing.png") });
    });
  });
}
