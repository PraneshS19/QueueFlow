import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/e2e',
  testMatch:
    process.env.E2E_MODE === 'mock'
      ? ['frontend.spec.ts', 'design-system.spec.ts']
      : [
          'fullstack.spec.ts',
          'accessibility.spec.ts',
          'management.spec.ts',
          'refinement.spec.ts',
          'review.spec.ts',
        ],
  timeout: 45000,
  expect: { timeout: 10000 },
  fullyParallel: false,
  outputDir: process.env.E2E_RESULTS_DIR || 'test-results',
  workers: 1,
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: process.env.E2E_REPORT_DIR || 'playwright-report' }],
  ],
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://127.0.0.1:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    headless: process.env.E2E_HEADED !== 'true',
    launchOptions: process.env.E2E_EXECUTABLE_PATH
      ? { executablePath: process.env.E2E_EXECUTABLE_PATH }
      : {},
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
