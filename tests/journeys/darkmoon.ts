// Fixture for the nightly journeys: the built app served by `vite preview`
// (see config/playwright.journeys.config.ts), a fixed first-run state, and
// web fonts blocked so text renders in the installed fallback font. A failed
// journey gets its last step and the browser's errors attached.
import type { Page } from '@playwright/test';
import { test as base, expect } from '@playwright/test';
import { step as baseStep, type StepOpts } from './journey';
import { report, watch, type Diagnostics } from './diagnostics';

export { expect };

const watched = new WeakMap<Page, Diagnostics>();

export const test = base.extend({
  page: async ({ page, baseURL }, use, testInfo) => {
    // The first-run tutorial would sit on top of the game controls.
    await page.addInitScript(() => {
      window.localStorage.setItem('darkmoon-tutorial-complete', 'true');
    });
    await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, (route) => route.abort());
    const seen = watch(page, baseURL!);
    watched.set(page, seen);
    await use(page);
    if (testInfo.status !== testInfo.expectedStatus) {
      const body = report(seen, testInfo);
      console.log(body);
      await testInfo.attach('diagnostics.txt', { body, contentType: 'text/plain' });
    }
  },
});

/** journey.ts's step, remembered so a failure can say how far it got. */
export async function step(page: Page, title: string, fn: () => Promise<void>, opts: StepOpts = {}) {
  watched.get(page)?.steps.push(title);
  return baseStep(page, title, fn, opts);
}

/** Uncaught page errors so far; the journey asserts the list is empty at the end. */
export function pageErrors(page: Page): string[] {
  return watched.get(page)!.pageErrors;
}

/** Let fonts load before a baseline (the screenshot itself stops animations). */
export async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready);
}
