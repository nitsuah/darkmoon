import { test, expect } from "@playwright/test";

test("solo first load reports navigation and resource timing at app readiness", async ({ page }) => {
  test.setTimeout(120000);
  await page.addInitScript(() => {
    window.localStorage.setItem("darkmoon-tutorial-complete", "true");
  });

  const canvas = page.locator("canvas").first();
  let appReady = false;

  const capture = () => page.evaluate(() => {
    const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const resources = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
    return {
      navigation: navigation ? {
        durationMs: navigation.duration,
        dnsMs: navigation.domainLookupEnd - navigation.domainLookupStart,
        connectMs: navigation.connectEnd - navigation.connectStart,
        requestToResponseMs: navigation.responseStart - navigation.requestStart,
        responseMs: navigation.responseEnd - navigation.responseStart,
        domInteractiveMs: navigation.domInteractive,
        domContentLoadedMs: navigation.domContentLoadedEventEnd,
        loadEventMs: navigation.loadEventEnd,
      } : null,
      resources: {
        count: resources.length,
        totalDurationMs: resources.reduce((total, entry) => total + entry.duration, 0),
        slowest: resources
          .slice()
          .sort((left, right) => right.duration - left.duration)
          .slice(0, 10)
          .map(({ name, initiatorType, duration, transferSize }) => ({
            name, initiatorType, durationMs: duration, transferSize,
          })),
      },
    };
  });

  try {
    await page.goto("/solo", { waitUntil: "domcontentloaded" });
    await page.waitForFunction(
      () => Boolean((window as Window & { __darkmoonTest?: unknown }).__darkmoonTest),
      null,
      { timeout: 90000 },
    );
    await expect(canvas).toBeVisible({ timeout: 10000 });
    appReady = true;
  } finally {
    const diagnostics = await capture().catch((error) => ({ captureError: String(error) }));
    await test.info().attach("first-load-performance.json", {
      body: JSON.stringify({ appReady, ...diagnostics }, null, 2),
      contentType: "application/json",
    });
    console.log("First-load performance:", JSON.stringify({ appReady, ...diagnostics }));
  }

  expect(appReady, "the Solo app-ready probe should appear after startup").toBe(true);
});
