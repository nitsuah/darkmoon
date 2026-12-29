// What the browser saw, attached to a failed journey with the step it was on.
import type { Page, TestInfo } from '@playwright/test';

export interface Diagnostics {
  /** Uncaught exceptions. */
  pageErrors: string[];
  consoleErrors: string[];
  /** Requests to the app that failed; blocked third parties are expected. */
  failedRequests: string[];
  steps: string[];
}

export function watch(page: Page, origin: string): Diagnostics {
  const seen: Diagnostics = { pageErrors: [], consoleErrors: [], failedRequests: [], steps: [] };
  page.on('pageerror', (e) => seen.pageErrors.push(`${e.message}\n${e.stack ?? ''}`));
  page.on('console', (m) => {
    if (m.type() === 'error') seen.consoleErrors.push(m.text());
  });
  page.on('requestfailed', (r) => {
    const reason = r.failure()?.errorText ?? '';
    // A reload or navigation aborts whatever was still loading.
    if (r.url().startsWith(origin) && !reason.includes('ERR_ABORTED')) {
      seen.failedRequests.push(`${r.method()} ${r.url()} ${reason}`);
    }
  });
  return seen;
}

export function report(seen: Diagnostics, info: TestInfo): string {
  const list = (items: string[]) => (items.length ? items.join('\n  ') : 'none');
  return [
    `journey: ${info.title}`,
    `project: ${info.project.name}`,
    `last step: ${seen.steps.at(-1) ?? 'none started'}`,
    `page errors:\n  ${list(seen.pageErrors)}`,
    `console errors:\n  ${list(seen.consoleErrors)}`,
    `failed requests:\n  ${list(seen.failedRequests)}`,
  ].join('\n');
}
