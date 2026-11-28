import { defineConfig, devices } from "@playwright/test";

import { apiPort, databaseUrl, LOG_NOW, webPort } from "./e2e/env";

// The browser suite starts its own API and web app against a test database seeded from captured
// samples, so it never touches the dev servers or dev data. Ports and database: see e2e/env.ts.
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://127.0.0.1:${webPort}`,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      testIgnore: /(new-events|widget-data|event-regrouped)\.spec\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },
    {
      // Adds events to the shared test database, so it runs only after every read-only test.
      name: "chromium-writes",
      testMatch: /(new-events|event-regrouped)\.spec\.ts/,
      dependencies: ["chromium"],
      use: { ...devices["Desktop Chrome"] },
    },
    {
      // Loads a KEV catalog and an event, so it runs last: an event it adds would otherwise
      // show in the new-events bar while that spec is counting.
      name: "chromium-widget-data",
      testMatch: /widget-data\.spec\.ts/,
      dependencies: ["chromium-writes"],
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: [
    {
      command:
        "uv run python -m compromised.seed --reset" +
        " bleepingcomputer=tests/fixtures/real/bleepingcomputer.xml" +
        " securityaffairs=tests/fixtures/real/securityaffairs.xml" +
        " thehackernews=tests/fixtures/real/thehackernews.xml" +
        " bleepingcomputer=tests/fixtures/synthetic/text-not-markup.xml" +
        " bleepingcomputer=tests/fixtures/synthetic/vulnerability-gate.xml" +
        " securityweek=tests/fixtures/synthetic/publisher-images.xml" +
        " --sample-enrichment tests/fixtures/synthetic/enrichment-replies.json" +
        ` && uv run uvicorn compromised.api:create_app --factory --port ${apiPort}`,
      cwd: "../api",
      // TEST_NOW (honoured only with ENVIRONMENT=test) pins the incident log's clock and the
      // samples' fetch time, so its days and places never drift out of the window (#18). The
      // lookup's 90-day window ends at TEST_LOOKUP_NOW, so the seeded November 2026 events stay in it.
      env: {
        DATABASE_URL: databaseUrl,
        ENVIRONMENT: "test",
        TEST_NOW: LOG_NOW,
        TEST_LOOKUP_NOW: "2026-11-28T12:00:00+00:00",
      },
      url: `http://127.0.0.1:${apiPort}/healthz`,
      reuseExistingServer: false,
    },
    {
      command: `pnpm build && pnpm start --port ${webPort}`,
      // SAMPLE_PREVIEW builds the clearly labelled /preview route so the suite can check it.
      env: { API_URL: `http://127.0.0.1:${apiPort}`, SAMPLE_PREVIEW: "1" },
      url: `http://127.0.0.1:${webPort}`,
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
