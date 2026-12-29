import { test, expect, type CDPSession, type Page } from "@playwright/test";
import type { DarkmoonTestProbe } from "../src/lib/testProbe";

declare global {
  interface Window {
    __darkmoonTest?: DarkmoonTestProbe;
  }
}

// Real touches on the phone controls, checked against game state (#652). Runs in
// the mobile-portrait and mobile-landscape projects.

type Point = { x: number; y: number; id: number };

const FIRE = "#mobile-action-button-Fire";
const JUMP = "#mobile-action-button-Jump";
const SPRINT = "#mobile-action-button-Sprint";
const MOVE = ".joystick-container.left .joystick-base";
const LOOK = ".joystick-container.right .joystick-base";

const snapshot = (page: Page) =>
  page.evaluate(() => window.__darkmoonTest!.getSnapshot());
const position = async (page: Page) => (await snapshot(page)).position!;
const ammo = async (page: Page) => (await snapshot(page)).ammo!;

async function centre(page: Page, selector: string, id = 1): Promise<Point> {
  const box = await page.locator(selector).boundingBox();
  if (!box) throw new Error(`${selector} is not on screen`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, id };
}

// page.touchscreen only supports tap(), so holds and drags go through CDP.
// Every event lists all the fingers that are down.
const touch = (
  cdp: CDPSession,
  type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel",
  ...touchPoints: Point[]
) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });

/** A deathmatch round with the bots still, standing on the ground. */
async function startRound(page: Page) {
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
        .tap({ timeout: 10_000 });
    }
    await expect(status).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText("PROTECTED")).toBeHidden({ timeout: 30_000 });
    await page.evaluate(() => {
      window.__darkmoonTest!.freezeBots(true);
      window.__darkmoonTest!.disablePickups(true);
    });
  }).toPass({ timeout: 90_000 });
  await expect
    .poll(async () => (await position(page)).y, { timeout: 15_000 })
    .toBeLessThanOrEqual(0.01);
}

/** Put a weapon with a counted magazine in the player's hands. */
async function equip(page: Page, weaponId: "smg" | "rocket", rounds: number) {
  await page.evaluate((id) => {
    const probe = window.__darkmoonTest!;
    probe.disablePickups(false);
    window.dispatchEvent(
      new CustomEvent("weapon-pickup", { detail: { weaponId: id } }),
    );
    probe.disablePickups(true);
  }, weaponId);
  await expect.poll(() => ammo(page), { timeout: 15_000 }).toBe(rounds);
}

test.beforeEach(async ({ page }) => {
  test.setTimeout(180_000);
  await startRound(page);
});

test("the sticks move and turn the player, and let go", async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);

  const start = await position(page);
  const walked = async () => {
    const now = await position(page);
    return Math.hypot(now.x - start.x, now.z - start.z);
  };
  const move = await centre(page, MOVE);
  await touch(cdp, "touchStart", move);
  await touch(cdp, "touchMove", { ...move, y: move.y - 40 });
  await expect.poll(walked, { timeout: 15_000 }).toBeGreaterThan(0.5);
  await touch(cdp, "touchEnd");

  // Once released, two readings a moment apart agree.
  await expect
    .poll(
      async () => {
        const before = await position(page);
        await page.waitForTimeout(300);
        const after = await position(page);
        return Math.hypot(after.x - before.x, after.z - before.z);
      },
      { timeout: 15_000 },
    )
    .toBeLessThan(0.05);

  const heading = () =>
    page.evaluate(() => window.__darkmoonTest!.getAimRays()!.fire);
  const before = await heading();
  const look = await centre(page, LOOK);
  await touch(cdp, "touchStart", look);
  await touch(cdp, "touchMove", { ...look, x: look.x + 40 });
  await expect
    .poll(
      async () => {
        const now = await heading();
        return Math.hypot(now.x - before.x, now.z - before.z);
      },
      { timeout: 15_000 },
    )
    .toBeGreaterThan(0.2);
  await touch(cdp, "touchEnd");
});

test("fire shoots once per cooldown while held and stops on lift or cancel", async ({
  page,
}) => {
  const cdp = await page.context().newCDPSession(page);
  const fire = await centre(page, FIRE);

  // A rocket reloads for longer than this press, so one press is one shot.
  await equip(page, "rocket", 3);
  await touch(cdp, "touchStart", fire);
  await expect.poll(() => ammo(page), { timeout: 15_000 }).toBe(2);
  await touch(cdp, "touchEnd");
  // Past the cooldown: nothing else pressed the button again.
  await page.waitForTimeout(2_500);
  expect(await ammo(page), "one press, one shot").toBe(2);

  await equip(page, "smg", 40);
  for (const lift of ["touchEnd", "touchCancel"] as const) {
    const before = await ammo(page);
    await touch(cdp, "touchStart", fire);
    await expect
      .poll(() => ammo(page), { timeout: 15_000 })
      .toBeLessThan(before - 2);
    await touch(cdp, lift);
    await page.waitForTimeout(300);
    const after = await ammo(page);
    await page.waitForTimeout(700);
    expect(await ammo(page), `still firing after ${lift}`).toBe(after);
  }
});

test("jump leaves the ground and lands", async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  await touch(cdp, "touchStart", await centre(page, JUMP));
  await expect
    .poll(async () => (await position(page)).y, {
      intervals: [50],
      timeout: 15_000,
    })
    .toBeGreaterThan(0.3);
  await touch(cdp, "touchEnd");
  // The game runs slower than the clock on a runner that draws few frames.
  await expect
    .poll(async () => (await position(page)).y, { timeout: 60_000 })
    .toBeLessThanOrEqual(0.01);
});

test("a held sprint speeds up the walk until it is let go", async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  const move = await centre(page, MOVE, 1);
  const sprint = await centre(page, SPRINT, 2);
  const forward = { ...move, y: move.y - 40 };

  // Units per second, timed in the page so a slow runner does not matter.
  const speed = () =>
    page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          const read = () => window.__darkmoonTest!.getSnapshot().position!;
          const from = read();
          const startedAt = performance.now();
          setTimeout(() => {
            const to = read();
            resolve(
              Math.hypot(to.x - from.x, to.z - from.z) /
                ((performance.now() - startedAt) / 1000),
            );
          }, 300);
        }),
    );

  // Walk out further than the sprint brings the player back, so that neither
  // ends against whatever is behind the spawn point.
  const back = { ...move, y: move.y + 40 };
  await touch(cdp, "touchStart", move);
  await touch(cdp, "touchMove", forward);
  await page.waitForTimeout(600);
  const walking = await speed();
  await touch(cdp, "touchStart", forward, sprint);
  await touch(cdp, "touchMove", back, sprint);
  await page.waitForTimeout(100);
  const sprinting = await speed();
  // DevTools can only lift every finger at once, so the thumb goes back on the
  // stick: sprint must not stay held after its finger is gone.
  await touch(cdp, "touchEnd");
  await touch(cdp, "touchStart", move);
  await touch(cdp, "touchMove", forward);
  await expect(page.locator(SPRINT)).not.toHaveClass(/pressed/);
  await page.waitForTimeout(100);
  const after = await speed();
  await touch(cdp, "touchEnd");

  const speeds = JSON.stringify({ walking, sprinting, after });
  expect(sprinting, speeds).toBeGreaterThan(walking * 1.25);
  expect(after, speeds).toBeGreaterThan(walking * 0.5);
  expect(after, speeds).toBeLessThan(sprinting * 0.85);
});

test("controls have names and stay on screen through a rotation", async ({
  page,
}) => {
  const { width, height } = page.viewportSize()!;
  for (const size of [
    { width: height, height: width },
    { width, height },
  ]) {
    await page.setViewportSize(size);
    for (const selector of [MOVE, LOOK, FIRE, JUMP, SPRINT]) {
      await expect(page.locator(selector)).toBeInViewport({ ratio: 1 });
    }
  }
  const unnamed = await page.getByRole("button").evaluateAll((buttons) =>
    buttons
      .filter(
        (button) =>
          button.getClientRects().length > 0 &&
          !(
            button.getAttribute("aria-label") ||
            button.textContent?.trim() ||
            button.getAttribute("title")
          ),
      )
      .map((button) => button.outerHTML),
  );
  expect(unnamed).toEqual([]);
});
