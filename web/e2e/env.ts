import { tmpdir } from "node:os";
import { join } from "node:path";

// Shared settings for the browser suite. Every value can be overridden by environment variable,
// so several checkouts can run the suite at once against their own database and ports.
export const databaseUrl =
  process.env.E2E_DATABASE_URL ?? "postgresql:///compromised_test";
export const apiPort = Number(process.env.E2E_API_PORT ?? 8100);
export const webPort = Number(process.env.E2E_WEB_PORT ?? 3100);
// The same build started a second time with a Brandfetch client ID (#20), for logos.spec.ts.
export const logoWebPort = Number(process.env.E2E_LOGO_WEB_PORT ?? webPort + 1);
/** A made-up client ID: logos.spec.ts answers every cdn.brandfetch.io request itself. */
export const brandfetchClientId = "e2e-test-client";
// The API's budget for a direct client in the suite (requests per minute), and the secret its
// server shares with the web app's server. Test values only.
export const directBudget = 30;
export const webServerToken = "browser-suite-token";
// The suite's "now": the API's clock is held here (TEST_NOW), and specs date their synthetic
// stories from it, so no result depends on the day the suite runs (#14). The seeded captures
// are from 25-26 November 2026.
export const suiteNow = new Date("2026-11-28T12:00:00Z");
/** The incident log's fixed "now" in the browser suite (#18): two days after the samples. */
export const LOG_NOW = "2026-11-28T12:00:00Z";

// Accounts (#24): the API's development mail sink writes sign-in emails here as JSON files, and
// the account spec reads its link from them. Outside the repository; one folder per API port.
export const mailSinkDir = join(tmpdir(), `compromised-e2e-mail-${apiPort}`);
