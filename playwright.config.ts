import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: {
    timeout: 12_000,
  },
  reporter: [['list']],
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:3100',
    trace: 'on-first-retry',
    timezoneId: 'Asia/Jakarta',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'pnpm exec next start -p 3100 -H 127.0.0.1',
    url: 'http://127.0.0.1:3100',
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      DEMO_MODE: 'true',
      PAYMENT_MODE: 'mock',
      APP_URL: 'http://127.0.0.1:3100',
      SESSION_SECRET: 'meetinglab-e2e-session-secret',
      XENDIT_CALLBACK_TOKEN: 'meetinglab-demo-callback-token',
      CRON_SECRET: 'meetinglab-e2e-cron-secret',
    },
  },
});

