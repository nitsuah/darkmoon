import type { Page } from '@playwright/test';
import { test, expect, step, pageErrors } from './darkmoon';
import * as game from './game';

// A whole round on film, also when it passes.
test.use({ video: 'on' });

test('player plays a deathmatch round and leaves it', {
  tag: ['@feature:deathmatch'],
}, async ({ page }) => {
  await game.openSolo(page);

  await step(page, 'start a deathmatch', async () => {
    await game.startRound(page, 'deathmatch');
  }, { screenshot: false });

  // The round starts with the unlimited laser, so a shot leaves no number on
  // screen; the kill score is what moves.
  await step(page, 'fire while the kill score climbs', async () => {
    const before = await game.kills(page);
    await game.fireUntil(page, async () => (await game.kills(page)) > before);
  }, { screenshot: false });

  await step(page, 'pause and resume', async () => {
    await game.pause(page);
    await game.resume(page);
  }, { screenshot: false });

  await step(page, 'stop the round and see the results', async () => {
    await game.endRound(page);
  }, { screenshot: false });

  await step(page, 'go back to the mode menu', async () => {
    await game.backToMenu(page);
  }, { screenshot: false });

  expect(pageErrors(page), 'uncaught page errors in deathmatch').toEqual([]);
});

/** The points in the tag score list, added up. */
async function tagPoints(page: Page): Promise<number> {
  const text = await page.getByTestId('status-panel').innerText();
  return [...text.matchAll(/🏷️ .+?: (\d+)/g)].reduce((sum, [, points]) => sum + Number(points), 0);
}

test('player plays a round of tag and leaves it', {
  tag: ['@feature:tag'],
}, async ({ page }) => {
  const status = page.getByTestId('status-panel');
  // Who starts as "it" is random, and only that player can pass it on. With a
  // bot as "it" the round moves without the player having to hit anyone.
  await step(page, 'start a round of tag with a bot as it', async () => {
    await expect(async () => {
      await game.openSolo(page);
      await game.startRound(page, 'tag');
      if ((await status.innerText()).includes('YOU ARE IT!')) {
        throw new Error('the player is it: start again');
      }
    }).toPass({ timeout: 180_000 });
    await expect(status).toContainText('is IT');
  }, { screenshot: false });

  await step(page, 'see the bot tag someone', async () => {
    await expect
      .poll(async () => (await status.innerText()).includes('YOU ARE IT!') || (await tagPoints(page)) > 0, {
        timeout: 90_000,
      })
      .toBe(true);
  }, { screenshot: false });

  await step(page, 'pause and resume', async () => {
    await game.pause(page);
    await game.resume(page);
  }, { screenshot: false });

  await step(page, 'stop the round and see the points', async () => {
    await game.endRound(page);
    await expect(page.getByText(/\d+ pts/).first()).toBeVisible();
  }, { screenshot: false });

  await step(page, 'go back to the mode menu', async () => {
    await game.backToMenu(page);
  }, { screenshot: false });

  expect(pageErrors(page), 'uncaught page errors in tag').toEqual([]);
});

test('player plays capture the flag and leaves it', {
  tag: ['@feature:ctf'],
}, async ({ page }) => {
  const status = page.getByTestId('status-panel');
  await game.openSolo(page);

  await step(page, 'start capture the flag on a team at nil all', async () => {
    await game.startRound(page, 'ctf');
    await expect(status).toContainText(/Team (A|B)/);
    await expect(status).toContainText('🔵 0 - 0 🔴');
  }, { screenshot: false });

  await step(page, 'pause and resume', async () => {
    await game.pause(page);
    await game.resume(page);
  }, { screenshot: false });

  await step(page, 'stop the round and see the captures', async () => {
    await game.endRound(page);
    await expect(page.getByText(/\d+ caps/).first()).toBeVisible();
  }, { screenshot: false });

  await step(page, 'go back to the mode menu', async () => {
    await game.backToMenu(page);
  }, { screenshot: false });

  expect(pageErrors(page), 'uncaught page errors in capture the flag').toEqual([]);
});

test('player shoots in the gallery and leaves it', {
  tag: ['@feature:shooting-gallery'],
}, async ({ page }) => {
  await game.openSolo(page);

  await step(page, 'start the gallery and fire a shot', async () => {
    await game.startRound(page, 'gallery');
    const before = await game.shotsFired(page);
    await game.fireUntil(page, async () => (await game.shotsFired(page)) > before);
  }, { screenshot: false });

  await step(page, 'stop the round and go back to the menu', async () => {
    await game.endRound(page);
    await game.backToMenu(page);
  }, { screenshot: false });

  expect(pageErrors(page), 'uncaught page errors in the gallery round').toEqual([]);
});
