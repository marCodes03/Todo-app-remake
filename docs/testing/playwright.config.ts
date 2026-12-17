import { defineConfig, devices } from '@playwright/test';

const WEB = process.env.WEB_URL ?? 'http://localhost:4401';
const API_HEALTH = process.env.API_HEALTH_URL ?? 'http://localhost:4400/api/health';
const CI = !!process.env.CI;

/**
 * Real-stack config: Angular (4401) + Express (4400) + Postgres (5433).
 * Postgres is NOT started here. Run `docker-compose up -d` and `npm run db:migrate` in backend/ first.
 * Every test signs up its own user, so tests are independent and can run in parallel.
 */
export default defineConfig({
  testDir: '.',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  workers: CI ? 2 : undefined,
  reporter: [['list'], ['html', { open: 'never' }]],
  timeout: 30_000,
  expect: { timeout: 7_000 },
  use: {
    baseURL: WEB,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    // Dates and "today" are local-time; pin them so month/week assertions are stable.
    locale: 'en-US',
    timezoneId: 'UTC',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'npm run dev',
      cwd: '../../backend',
      url: API_HEALTH,
      reuseExistingServer: !CI,
      timeout: 60_000,
      // Auth is rate limited per IP (default 10 per 15 min); one signup + login per test would trip it.
      env: { PORT: '4400', AUTH_RATE_LIMIT_MAX: '100000', FRONTEND_ORIGIN: WEB },
    },
    {
      command: 'npm start -- --port 4401',
      cwd: '../../frontend',
      url: WEB,
      reuseExistingServer: !CI,
      timeout: 120_000,
    },
  ],
});
