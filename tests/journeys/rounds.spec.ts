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

  await step(page, 'fire and spend ammo', async () => {
    await expect.poll(() => game.ammo(page)).not.toBeNull();
    const before = (await game.ammo(page))!;
    await game.fireUntil(page, async () => ((await game.ammo(page)) ?? before) < before);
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
