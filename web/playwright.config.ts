import { defineConfig, devices } from "@playwright/test";
import { e2eDatabaseUrl } from "./tests/e2e/database";

const port = 3100;
const fakeN8nPort = 3199;
const signingSecret = "e2e-test-signing-secret-32-chars-long";

export default defineConfig({
  testDir: "./tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  fullyParallel: true,
  // The app runs under `next dev`, which compiles each route on its first hit; with several
  // workers hitting cold routes at once, that alone outlasts the default timeouts.
  timeout: 60_000,
  expect: { timeout: 15_000 },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${port}`,
    trace: "on-first-retry",
    // Differs from the app server's TZ below, so times must be formatted in the viewer's zone.
    timezoneId: "Asia/Manila",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      // Stands in for n8n: verifies the webhook and calls back with 2 Proposals.
      command: "node tests/e2e/fake-n8n.ts",
      url: `http://localhost:${fakeN8nPort}`,
      reuseExistingServer: false,
      env: { FAKE_N8N_PORT: String(fakeN8nPort), N8N_SIGNING_SECRET: signingSecret },
    },
    {
      command: `pnpm dev --port ${port}`,
      url: `http://localhost:${port}`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: {
        DATABASE_URL: e2eDatabaseUrl,
        N8N_SIGNING_SECRET: signingSecret,
        N8N_WEBHOOK_BASE_URL: `http://localhost:${fakeN8nPort}/webhook`,
        APP_BASE_URL: `http://localhost:${port}`,
        BETTER_AUTH_SECRET: "e2e-test-auth-secret-of-32-chars-long",
        BETTER_AUTH_URL: `http://localhost:${port}`,
        // Mailpit (infra/docker-compose.yml, or a CI service); tests read magic links from its API.
        SMTP_HOST: "localhost",
        SMTP_PORT: "1025",
        EMAIL_FROM: "Right Night <hello@rightnight.test>",
        TZ: "UTC",
      },
    },
  ],
});
