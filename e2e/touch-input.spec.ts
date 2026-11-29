import { test, expect } from "@playwright/test";

type Position = { x: number; y: number; z: number };

type ProbeWindow = Window & {
  __darkmoonTest?: {
    getSnapshot: () => { position: Position | null };
  };
};

// Resizing the viewport alone does not make the app treat this as a phone.
test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

test("touch drag on the left joystick moves the player", async ({ page }) => {
  test.setTimeout(90000);

  const pageErrors: string[] = [];
  page.on("pageerror", (error) => {
    if (error.stack?.includes("/@vite/client")) return;
    pageErrors.push(`${error.message}\n${error.stack ?? ""}`);
  });

  await page.addInitScript(() => {
    window.localStorage.setItem("darkmoon-tutorial-complete", "true");
  });
  await page.goto("/solo");

  await expect(page.locator("canvas").first()).toBeVisible({ timeout: 10000 });

  const probePosition = () =>
    page.evaluate(
      () => (window as ProbeWindow).__darkmoonTest?.getSnapshot()?.position ?? null,
    );
  await expect.poll(async () => Boolean(await probePosition()), { timeout: 15000 }).toBe(true);

  const readPosition = async (): Promise<Position> => {
    const position = await probePosition();
    if (!position) throw new Error("Darkmoon test probe has no player position");
    return position;
  };

  // Wait for the player to land
  await expect
    .poll(async () => (await readPosition()).y, { timeout: 15000 })
    .toBeLessThanOrEqual(0.01);

  const joystick = page.locator(".joystick-container.left .joystick-base");
  await expect(joystick).toBeVisible({ timeout: 10000 });
  const box = await joystick.boundingBox();
  if (!box) throw new Error("Left joystick has no bounding box");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;

  const start = await readPosition();
  const distanceFromStart = async () => {
    const position = await readPosition();
    return Math.hypot(position.x - start.x, position.z - start.z);
  };

  // page.touchscreen only supports tap(), so send the drag through CDP.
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
    // The touch is still held while this polls
    await expect.poll(distanceFromStart, { timeout: 15000 }).toBeGreaterThan(0.5);
  } finally {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await cdp.detach();
  }

  expect(pageErrors, "uncaught application errors during touch movement").toEqual([]);
});
