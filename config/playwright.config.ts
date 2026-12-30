import { defineConfig } from '@playwright/test'

// Touch gameplay runs on the phone projects; everything else on desktop, where
// specs that need another size set it themselves. See e2e/README.md.
const TOUCH_GAMEPLAY = /touch-gameplay\.spec\.ts/

const phone = (width: number, height: number) => ({
    testMatch: TOUCH_GAMEPLAY,
    use: {
        viewport: { width, height },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
    },
})

export default defineConfig({
    testDir: '../e2e',
    outputDir: '../test-results',
    reporter: [
        ['list'],
        ['html', { outputFolder: '../playwright-report', open: 'never' }],
        ['json', { outputFile: '../test-results/e2e-report.json' }],
    ],
    use: {
        baseURL: 'http://localhost:4444',
        screenshot: 'only-on-failure',
        trace: 'retain-on-failure',
        video: 'retain-on-failure',
    },
    projects: [
        { name: 'desktop', testIgnore: TOUCH_GAMEPLAY },
        { name: 'mobile-portrait', ...phone(390, 844) },
        { name: 'mobile-landscape', ...phone(844, 390) },
    ],
})
