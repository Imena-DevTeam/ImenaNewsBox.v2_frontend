import { defineConfig, devices } from "@playwright/test";

/**
 * The end-to-end tests that need the real backend (`tests/backend`), against
 * a production build of this site. CI's `e2e-backend` job starts the
 * backend, a database and Mailpit, which catches the emails the backend
 * sends, so a test can read its own login code.
 *
 * Locally: the backend running with `SMTP_HOST=localhost SMTP_PORT=1025
 * SMTP_SECURITY=none` and Mailpit beside it, `CORS_ORIGINS` and
 * `FRONTEND_URL` set to http://localhost:3200, then `pnpm build` and
 * `pnpm test:e2e:backend`. See tests/backend/env.ts for the rest.
 */
export default defineConfig({
  testDir: "./tests/backend",
  timeout: 120_000,
  /* The tests share one seeded backend and build on each other's records. */
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: [["html", { outputFolder: "playwright-report-backend" }]],
  use: {
    baseURL: "http://localhost:3200",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "pnpm start --port 3200",
    url: "http://localhost:3200",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      API_URL: process.env.API_URL ?? "http://127.0.0.1:8000/api/v1",
      FRONTEND_ORIGIN: "http://localhost:3200",
      AUTH_SECRET: process.env.AUTH_SECRET ?? "",
    },
  },
});
