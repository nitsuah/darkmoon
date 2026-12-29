// Player actions and state checks for journeys. Everything here goes through
// what a player can see: the production build has no test probe, and the WebGL
// canvas is never compared pixel by pixel.
import type { Locator, Page } from '@playwright/test';
import { expect } from '@playwright/test';

export type Mode = 'gallery' | 'tag' | 'deathmatch' | 'ctf';

const MODES: Record<Mode, { button: RegExp; title: RegExp }> = {
  gallery: { button: /Shooting Gallery/, title: /🎯 GALLERY/ },
  tag: { button: /🏃 Tag/, title: /🏃 TAG/ },
  deathmatch: { button: /Deathmatch/, title: /💀 DEATHMATCH/ },
  ctf: { button: /CTF/, title: /🚩 CTF/ },
};

const menu = (page: Page) => page.getByTestId('mode-menu');
const status = (page: Page) => page.getByTestId('status-panel');

/** Open /solo and wait until a mode can be picked. */
export async function openSolo(page: Page) {
  await page.goto('/solo');
  await expect(menu(page)).toBeVisible({ timeout: 90_000 });
  await expect(page.locator('canvas').first()).toBeVisible({ timeout: 90_000 });
}

/** Seconds left on the round clock. */
export async function secondsLeft(page: Page): Promise<number> {
  const text = await status(page).innerText();
  const [, minutes, seconds] = /⏱️\s*(\d+):(\d+)/.exec(text) ?? [];
  expect(minutes, `no round clock in: ${text}`).toBeDefined();
  return Number(minutes) * 60 + Number(seconds);
}

/** Start a round from the mode menu and wait until its clock runs. */
export async function startRound(page: Page, mode: Mode) {
  await menu(page).getByRole('button', { name: MODES[mode].button }).click();
  await expect(status(page)).toContainText(MODES[mode].title);
  const start = await secondsLeft(page);
  await expect.poll(() => secondsLeft(page)).toBeLessThan(start);
}

/**
 * The rounds in the magazine, as the status panel shows them (deathmatch).
 * null while it shows none, such as after picking up a weapon without ammo.
 */
export async function ammo(page: Page): Promise<number | null> {
  const [, rounds] = /\[(\d+)\]/.exec(await status(page).innerText()) ?? [];
  return rounds === undefined ? null : Number(rounds);
}

/** Shots fired this round (shooting gallery). */
export async function shotsFired(page: Page): Promise<number> {
  const text = await status(page).innerText();
  const [, shots] = /\d+\/(\d+) \(\d+%\)/.exec(text) ?? [];
  expect(shots, `no shot count in: ${text}`).toBeDefined();
  return Number(shots);
}

/**
 * Give the mouse back to the page. A real browser does this on Esc; headless
 * Chromium does not, and a captured mouse cannot click a button.
 */
const releaseMouse = (page: Page) => page.evaluate(() => document.exitPointerLock());

/**
 * Press the trigger on the game until `fired` holds: a press during spawn
 * protection or the weapon's cooldown does nothing.
 */
export async function fireUntil(page: Page, fired: () => Promise<boolean>) {
  const { width, height } = page.viewportSize()!;
  await expect(async () => {
    await page.mouse.move(width / 2, height / 2);
    await page.mouse.down();
    await page.mouse.up();
    expect(await fired()).toBe(true);
  }).toPass({ timeout: 60_000 });
}

const pauseHeading = (page: Page): Locator => page.getByRole('heading', { name: /PAUSED/ });

export async function pause(page: Page) {
  await page.keyboard.press('Escape');
  await expect(pauseHeading(page)).toBeVisible();
}

export async function resume(page: Page) {
  await releaseMouse(page);
  await page.getByRole('button', { name: /Resume/ }).click();
  await expect(pauseHeading(page)).toBeHidden();
}

/** Stop the round and wait for the results. */
export async function endRound(page: Page) {
  await releaseMouse(page);
  await status(page).getByRole('button', { name: /Stop Game/ }).click();
  await expect(page.getByRole('button', { name: /Play Again/ })).toBeVisible();
}

export async function backToMenu(page: Page) {
  await releaseMouse(page);
  await page.getByRole('button', { name: /Main Menu/ }).first().click();
  await expect(menu(page)).toBeVisible();
}
