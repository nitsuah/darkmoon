import { test, expect } from "@playwright/test";

type Position = { x: number; y: number; z: number };

test("movement works when pointer lock is unavailable", async ({ page }, testInfo) => {
  test.setTimeout(90000);

  const pageErrors: string[] = [];
  page.on("pageerror", (error) => {
    if (error.stack?.includes("/@vite/client")) return;
    pageErrors.push(`${error.message}\n${error.stack ?? ""}`);
  });

  await page.addInitScript(() => {
    window.localStorage.setItem("darkmoon-tutorial-complete", "true");
    HTMLCanvasElement.prototype.requestPointerLock = () =>
      Promise.reject(new Error("pointer lock unavailable"));
  });

  await page.goto("/solo");

  const canvas = page.locator("canvas").first();
  await expect(canvas).toBeVisible({ timeout: 10000 });

  const hasPositionProbe = async () =>
    page.evaluate(() => {
      const probe = (
        window as Window & {
          __darkmoonTest?: {
            getSnapshot: () => { position: Position | null };
          };
        }
      ).__darkmoonTest;
      return Boolean(probe?.getSnapshot()?.position);
    });
  await expect.poll(hasPositionProbe, { timeout: 15000 }).toBe(true);

  const readPosition = async (): Promise<Position> => {
    const position = await page.evaluate(() => {
      const probe = (
        window as Window & {
          __darkmoonTest?: {
            getSnapshot: () => { position: Position | null };
          };
        }
      ).__darkmoonTest;
      return probe?.getSnapshot()?.position ?? null;
    });
    if (!position) throw new Error("Darkmoon test probe has no player position");
    return position;
  };

  await expect
    .poll(async () => (await readPosition()).y, { timeout: 15000 })
    .toBeLessThanOrEqual(0.01);

  await canvas.click();
  expect(await page.evaluate(() => document.pointerLockElement === null)).toBe(true);

  const startPos = await readPosition();
  const startX = startPos.x;
  const startZ = startPos.z;

  try {
    await page.keyboard.down("w");
    await expect.poll(async () => {
      const pos = await readPosition();
      const dx = pos.x - startX;
      const dz = pos.z - startZ;
      return Math.hypot(dx, dz);
    }, { timeout: 15000 }).toBeGreaterThan(0.5);
  } finally {
    await page.keyboard.up("w");
  }

  expect(pageErrors, "uncaught application errors during fallback movement").toEqual([]);
});