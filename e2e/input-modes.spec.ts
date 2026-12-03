import { test, expect, type Page } from "@playwright/test";
import type { DarkmoonTestProbe, TestSnapshot } from "../src/lib/testProbe";

declare global {
  interface Window {
    __darkmoonTest?: DarkmoonTestProbe;
  }
}

type Vec3 = { x: number; y: number; z: number };
type Position = Vec3;

const SLOW = { timeout: 30_000 };
const MOVEMENT_TIMEOUT = { timeout: 15_000 };

function trackPageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => {
    if (error.stack?.includes("/@vite/client")) return;
    errors.push(`${error.message}\n${error.stack ?? ""}`);
  });
  return errors;
}

const snapshot = (page: Page): Promise<TestSnapshot> =>
  page.evaluate(() => {
    const snap = window.__darkmoonTest?.getSnapshot();
    if (!snap) throw new Error("Darkmoon test probe is not installed");
    return snap;
  });

async function waitForLanding(page: Page): Promise<void> {
  await expect
    .poll(async () => (await snapshot(page)).position?.y ?? 1, MOVEMENT_TIMEOUT)
    .toBeLessThanOrEqual(0.01);
  await page.waitForTimeout(250);
}

async function readPosition(page: Page): Promise<Position> {
  const position = await page.evaluate(() => {
    const probe = window.__darkmoonTest!;
    return probe.getSnapshot().position;
  });
  if (!position) throw new Error("Darkmoon test probe has no player position");
  return position;
}

async function moveAndMeasure(page: Page, action: () => Promise<void>): Promise<number> {
  const start = await readPosition(page);
  await action();
  const end = await readPosition(page);
  return Math.hypot(end.x - start.x, end.z - start.z);
}

test.describe("input modes: desktop", () => {
  test.setTimeout(180_000);

  test("pointer lock acquisition, movement while locked, and release", async ({ page }) => {
    const errors = trackPageErrors(page);

    await page.addInitScript(() => {
      window.localStorage.setItem("darkmoon-tutorial-complete", "true");
    });
    await page.goto("/solo");

    const canvas = page.locator("canvas").first();
    await expect(canvas).toBeVisible({ timeout: 10_000 });
    await expect.poll(() => page.evaluate(() => Boolean(window.__darkmoonTest)), SLOW).toBe(true);

    const appPointerLocked = () => page.evaluate(() => window.__darkmoonTest?.getPointerLocked() ?? false);
    const browserPointerLocked = () => page.evaluate(() => document.pointerLockElement === document.querySelector("canvas"));

    // Acquire pointer lock
    await canvas.click();
    await expect.poll(browserPointerLocked, { timeout: 10_000 }).toBe(true);
    await expect.poll(appPointerLocked, { timeout: 5_000 }).toBe(true);

    // Move while locked (hold 'W')
    await expect.poll(async () => Boolean((await snapshot(page)).position), SLOW).toBe(true);
    await waitForLanding(page);
    const displacement = await moveAndMeasure(page, async () => {
      await page.keyboard.down("w");
      await page.waitForTimeout(1_500);
      await page.keyboard.up("w");
    });
    expect(displacement).toBeGreaterThan(0.5);
    expect(await appPointerLocked(), "still locked while moving").toBe(true);

    // Release pointer lock via browser API
    await page.evaluate(async () => {
      if (document.pointerLockElement) await document.exitPointerLock();
    });
    await expect.poll(browserPointerLocked, { timeout: 10_000 }).toBe(false);
    await expect.poll(appPointerLocked, { timeout: 5_000 }).toBe(false);

    expect(errors, "uncaught application errors").toEqual([]);
  });

  test("fallback movement when pointer lock is unavailable", async ({ page }) => {
    const errors = trackPageErrors(page);

    await page.addInitScript(() => {
      window.localStorage.setItem("darkmoon-tutorial-complete", "true");
      HTMLCanvasElement.prototype.requestPointerLock = () => {
        document.documentElement.dataset.lockRefused = "true";
        return Promise.reject(new Error("pointer lock unavailable"));
      };
    });
    await page.goto("/solo");

    const canvas = page.locator("canvas").first();
    await expect(canvas).toBeVisible({ timeout: 10_000 });
    await expect.poll(() => page.evaluate(() => Boolean(window.__darkmoonTest)), SLOW).toBe(true);

    await waitForLanding(page);

    // The click asks for pointer lock, which is refused
    await canvas.click();
    await expect.poll(() => page.evaluate(() => document.documentElement.dataset.lockRefused), { timeout: 10_000 }).toBe("true");
    expect(await page.evaluate(() => document.pointerLockElement === null)).toBe(true);
    expect(await page.evaluate(() => window.__darkmoonTest?.getPointerLocked() ?? false)).toBe(false);

    // Keyboard movement still works
    const displacement = await moveAndMeasure(page, async () => {
      await page.keyboard.down("w");
      await page.waitForTimeout(1_500);
      await page.keyboard.up("w");
    });
    expect(displacement).toBeGreaterThan(0.5);

    expect(errors, "uncaught application errors during fallback movement").toEqual([]);
  });
});

test.describe("input modes: mobile", () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });
  test.setTimeout(180_000);

  test("touch input and movement in phone viewport", async ({ page }) => {
    const errors = trackPageErrors(page);

    await page.addInitScript(() => {
      window.localStorage.setItem("darkmoon-tutorial-complete", "true");
    });
    await page.goto("/solo");

    await expect(page.locator("canvas").first()).toBeVisible({ timeout: 10_000 });
    await expect.poll(() => page.evaluate(() => Boolean(window.__darkmoonTest)), SLOW).toBe(true);

    const probePosition = () =>
      page.evaluate(() => (window as Window & { __darkmoonTest?: { getSnapshot: () => { position: Position | null } } }).__darkmoonTest?.getSnapshot()?.position ?? null);

    await expect.poll(async () => Boolean(await probePosition()), MOVEMENT_TIMEOUT).toBe(true);
    await waitForLanding(page);

    // Find left joystick
    const joystick = page.locator(".joystick-container.left .joystick-base");
    await expect(joystick).toBeVisible({ timeout: 10_000 });
    const box = await joystick.boundingBox();
    if (!box) throw new Error("Left joystick has no bounding box");
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;

    const start = await readPosition(page);
    const distanceFromStart = async () => {
      const position = await readPosition(page);
      return Math.hypot(position.x - start.x, position.z - start.z);
    };

    // Use CDP for touch drag
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y, id: 1 }],
    });
    try {
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x, y: y - 40, id: 1 }],
      });
      await expect.poll(distanceFromStart, MOVEMENT_TIMEOUT).toBeGreaterThan(0.5);
    } finally {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await cdp.detach();
    }

    expect(errors, "uncaught application errors during touch movement").toEqual([]);
  });
});
