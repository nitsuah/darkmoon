// Fixture for the nightly journeys: the built app served by `vite preview`
// (see config/playwright.journeys.config.ts), a fixed first-run state, and
// web fonts blocked so text renders in the installed fallback font. A failed
// journey gets its last step and the browser's errors attached.
import type { Page } from '@playwright/test';
import { test as base, expect } from '@playwright/test';
import { slug, step as baseStep, type StepOpts } from './journey';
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

/**
 * journey.ts's step, remembered so a failure can say how far it got, with a
 * picture of the screen (canvas and HUD) at its end in the HTML report.
 */
export async function step(page: Page, title: string, fn: () => Promise<void>, opts: StepOpts = {}) {
  const steps = watched.get(page)?.steps;
  steps?.push(title);
  await baseStep(page, title, fn, opts);
  // A file, not a buffer: a buffer would be inlined into report.json.
  const name = `${steps?.length ?? 0}-${slug(title)}`;
  const file = base.info().outputPath(`${name}.png`);
  await page.screenshot({ path: file });
  await base.info().attach(name, { path: file, contentType: 'image/png' });
}

/** Uncaught page errors so far; the journey asserts the list is empty at the end. */
export function pageErrors(page: Page): string[] {
  return watched.get(page)!.pageErrors;
}

/** Let fonts load before a baseline (the screenshot itself stops animations). */
export async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready);
}
