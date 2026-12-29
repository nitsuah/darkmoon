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
