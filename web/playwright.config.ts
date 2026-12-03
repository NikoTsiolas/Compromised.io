import { defineConfig, devices } from "@playwright/test";

import {
  apiPort,
  brandfetchClientId,
  databaseUrl,
  directBudget,
  logoWebPort,
  mailSinkDir,
  suiteNow,
  webPort,
  webServerToken,
} from "./e2e/env";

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
      testIgnore: /(new-events|widget-data|event-regrouped|logos)\.spec\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },
    {
      // Company logos from Brandfetch (#20), on the web server started with a client ID. Every
      // other spec runs without one, as the site does when the variable is unset.
      name: "chromium-logos",
      testMatch: /logos\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], baseURL: `http://127.0.0.1:${logoWebPort}` },
    },
    {
      // Adds events to the shared test database, so it runs only after every read-only test.
      name: "chromium-writes",
      testMatch: /(new-events|event-regrouped)\.spec\.ts/,
      dependencies: ["chromium", "chromium-logos"],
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
        // The Okta story (#22): research in which Okta is the reporter, never a victim.
        " thehackernews=tests/fixtures/real/thehackernews-okta.xml" +
        " bleepingcomputer=tests/fixtures/synthetic/text-not-markup.xml" +
        " bleepingcomputer=tests/fixtures/synthetic/vulnerability-gate.xml" +
        " securityweek=tests/fixtures/synthetic/publisher-images.xml" +
        " --sample-enrichment tests/fixtures/synthetic/enrichment-replies.json" +
        ` && uv run uvicorn compromised.api:create_app --factory --port ${apiPort}`,
      cwd: "../api",
      // The API's clock is held at this time (TEST_NOW), so the seeded November 2026 events stay
      // inside the lookup's, Trending's, the widgets' and the incident log's windows whatever day
      // the suite runs; the seed also dates its samples' fetch at it (#18).
      env: {
        DATABASE_URL: databaseUrl,
        ENVIRONMENT: "test",
        TEST_NOW: suiteNow.toISOString(),
        // Rate limits (#14): a direct client gets a small budget; the web server, which proves
        // itself with the shared token, a budget the whole suite cannot use up.
        RATE_LIMIT_PER_MINUTE: String(directBudget),
        RATE_LIMIT_WEB_PER_MINUTE: "1000000",
        // Views, reactions and ticked steps: with no reader's address (as here, off Vercel) every
        // request shares the web server's one engagement budget, which the suite's page views
        // alone would use up.
        RATE_LIMIT_ENGAGEMENT_PER_MINUTE: "1000000",
        WEB_SERVER_TOKEN: webServerToken,
        // Accounts (#24): sign-in emails go to files the account spec reads, never anywhere.
        MAIL_PROVIDER: "sink",
        MAIL_SINK_DIR: mailSinkDir,
        SITE_URL: `http://127.0.0.1:${webPort}`,
        RATE_LIMIT_SIGN_IN_PER_HOUR: "1000",
      },
      url: `http://127.0.0.1:${apiPort}/healthz`,
      reuseExistingServer: false,
    },
    {
      command: `pnpm build && pnpm start --port ${webPort}`,
      // SAMPLE_PREVIEW builds the clearly labelled /preview route so the suite can check it.
      env: {
        API_URL: `http://127.0.0.1:${apiPort}`,
        SAMPLE_PREVIEW: "1",
        WEB_SERVER_TOKEN: webServerToken,
      },
      url: `http://127.0.0.1:${webPort}`,
      reuseExistingServer: false,
      timeout: 180_000,
    },
    {
      // The build above, started again with a Brandfetch client ID (#20); the ID is read when a
      // page renders, so one build serves both. Web servers start one after another, so the
      // build has finished by now.
      command: `pnpm start --port ${logoWebPort}`,
      env: {
        API_URL: `http://127.0.0.1:${apiPort}`,
        SAMPLE_PREVIEW: "1",
        WEB_SERVER_TOKEN: webServerToken,
        NEXT_PUBLIC_BRANDFETCH_CLIENT_ID: brandfetchClientId,
      },
      url: `http://127.0.0.1:${logoWebPort}`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
