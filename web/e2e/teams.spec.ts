// Browser seam: email choices, teams and the email links (v1, #27; docs/api-email-and-teams.md;
// the owner, 2026-12-02: a team is a shared list of tools, chat posting, a weekly email for
// colleagues who confirm their own address, and no record of who did what). Signed in through the
// development mail sink, as account.spec.ts does; no email is ever sent anywhere.
import { execFileSync } from "node:child_process";
import { readdir, readFile } from "node:fs/promises";
import path, { join } from "node:path";

import { databaseUrl, mailSinkDir, suiteNow } from "./env";
import { signInWith } from "./sign-in";
import { expect, offline, test, type Page } from "./test";

offline();

// The suite runs no worker, so the queued invitation is sent here through the API's own outbox,
// into the same development mail sink, at the suite's held clock (TEST_NOW), as the API queued it.
const SEND_QUEUED = `
import os
from datetime import datetime
import psycopg
from compromised import config, mail, outbox
settings = config.load()
with psycopg.connect(settings.database_url, autocommit=True) as conn:
    print(outbox.send_due(conn, mail.from_settings(settings), datetime.fromisoformat(os.environ["TEST_NOW"])))
`;

function sendQueuedEmail() {
  execFileSync("uv", ["run", "python", "-c", SEND_QUEUED], {
    cwd: path.resolve(__dirname, "../../api"),
    env: { ...process.env, DATABASE_URL: databaseUrl, ENVIRONMENT: "test", MAIL_PROVIDER: "sink", MAIL_SINK_DIR: mailSinkDir, TEST_NOW: suiteNow.toISOString() },
    encoding: "utf8",
  });
}

async function linkSentTo(address: string, pattern: RegExp): Promise<string> {
  for (let attempt = 0; attempt < 100; attempt++) {
    for (const name of (await readdir(mailSinkDir).catch(() => [] as string[])).sort().reverse()) {
      const message = JSON.parse(await readFile(join(mailSinkDir, name), "utf8"));
      if (message.to === address) {
        const found = pattern.exec(message.text)?.[0];
        if (found) return found;
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error(`no email to ${address}`);
}

async function makeTeam(page: Page, name: string) {
  await page.goto("/teams");
  await page.getByLabel("Make a team").fill(name);
  await page.getByRole("button", { name: "Make the team" }).click();
  await expect(page).toHaveURL(/\/teams\/[0-9a-f-]{36}\?done=created$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
}

test("signed out, Teams says what a team is and asks the reader to sign in", async ({ page }) => {
  await page.goto("/teams");
  await expect(page.locator("[data-slot=teams-signed-out]")).toContainText("never what anyone read or ticked");
  await expect(page.getByRole("link", { name: "Sign in to make a team" })).toHaveAttribute("href", "/sign-in");
});

test("a reader's email choices start off and are kept", async ({ page }) => {
  await signInWith(page);
  const prefs = page.locator("[data-slot=email-prefs]");
  await expect(prefs.getByLabel(/^Alerts/)).not.toBeChecked();
  await expect(prefs.getByLabel(/^Weekly email/)).not.toBeChecked();
  await expect(page.locator("#account")).toContainText("only when we say Act now or Worth checking");
  await prefs.getByLabel(/^Alerts/).check();
  await prefs.getByRole("button", { name: "Save email choices" }).click();
  await expect(page).toHaveURL(/emailed=1/);
  await expect(page.locator("[data-slot=email-prefs]").getByLabel(/^Alerts/)).toBeChecked();
  await expect(page.locator("[data-slot=email-prefs]").getByLabel(/^Weekly email/)).not.toBeChecked();
});

test("an owner makes a team, adds a tool and a Slack channel whose address is never shown again", async ({ page }) => {
  await signInWith(page);
  await makeTeam(page, "Riverside Dental");
  await expect(page.locator("[data-slot=team-said]")).toContainText("Add the tools the company uses");

  await page.getByLabel("Add a tool").fill("1Password");
  await page.locator("[data-slot=add-tool]").getByRole("button", { name: "Add" }).click();
  const tool = page.locator("[data-slot=tool]", { hasText: "1Password" });
  await expect(tool).toBeVisible();
  // The tile says the most pressing verdict among its incidents, or that there were none.
  await expect(tool).toContainText(/Act now|Worth checking|No action needed|Not enough known yet|No incidents in 30 days|without a verdict/);
  // (the page's own "None of this means your company was affected" is the opposite statement)
  await expect(page.locator("main")).not.toContainText(/(?<!means )your company (was|is) (affected|compromised)/i);

  const secret = "https://hooks.slack.com/services/T0000/B0000/abcdefghijklmnopqrstWXYZ";
  await page.getByLabel("Webhook address").fill(secret);
  await page.getByLabel("Channel name").fill("IT alerts");
  await page.locator("[data-slot=add-channel]").getByRole("button", { name: "Connect" }).click();
  const channel = page.locator("[data-slot=channel]", { hasText: "IT alerts" });
  await expect(channel).toContainText("Slack");
  await expect(page.locator("main")).not.toContainText("abcdefghijklmnopqrst");
  await expect(page.getByRole("heading", { level: 1 }).locator("xpath=..")).toContainText("posts to IT alerts");

  // A Slack address with Microsoft Teams chosen, or an http:// address, says what is wrong.
  await page.locator("[data-slot=add-channel]").getByRole("radio", { name: "Microsoft Teams" }).check({ force: true });
  await page.getByLabel("Webhook address").fill("https://hooks.slack.com/services/T1/B1/xyz");
  await page.locator("[data-slot=add-channel]").getByRole("button", { name: "Connect" }).click();
  await expect(page.locator("[data-slot=team-said]")).toHaveText("That is a Slack address. Choose Slack, or paste the address Microsoft Teams gave you.");
  await expect(page.locator("[data-slot=post-preview]")).toContainText("A post looks like this");
  // how many to expect, from the real 30-day count at the team's levels
  await expect(page.locator("[data-slot=post-rate]")).toHaveText(/^(No posts in the last 30 days at your settings|About \d+ (posts? a week|a month) at the last 30 days' rate)\.$/);

  // A web address is refused as a tool's name, with the API's own words.
  await page.getByLabel("Add a tool").fill("https://example.com");
  await page.locator("[data-slot=add-tool]").getByRole("button", { name: "Add" }).click();
  await expect(page.locator("[data-slot=team-said]")).toHaveAttribute("role", "alert");
});

test("a colleague gets one invitation and joins the weekly email only by confirming it", async ({ page, browser }) => {
  test.setTimeout(60_000);
  await signInWith(page);
  await makeTeam(page, "Fourth Coffee");
  const colleague = `colleague-${Date.now()}@example.com`;
  await page.getByLabel("Colleague's email address").fill(colleague);
  await page.locator("[data-slot=invite]").getByRole("button", { name: "Invite" }).click();
  await expect(page.getByRole("list", { name: "Weekly email" })).toContainText(colleague);
  await expect(page.getByRole("list", { name: "Weekly email" })).toContainText("Invited");

  sendQueuedEmail();
  const link = await linkSentTo(colleague, /http:\/\/\S+\/teams\/confirm#token=[A-Za-z0-9._~-]+/);
  const other = await (await browser.newContext()).newPage();
  await other.goto(link);
  await other.waitForFunction(() => document.documentElement.dataset.hydrated !== undefined);
  await expect(other.getByRole("heading", { level: 1 })).toHaveText("Confirm the weekly email");
  await other.getByRole("button", { name: "Confirm" }).click();
  await expect(other.locator("[data-slot=confirm-team]")).toContainText("Fourth Coffee’s weekly email");

  await page.reload();
  await expect(page.getByRole("list", { name: "Weekly email" })).toContainText("Confirmed");
});

test("deleting a team needs its own confirmation", async ({ page }) => {
  await signInWith(page);
  await makeTeam(page, "Contoso Ltd");
  await page.locator("[data-slot=delete-team] summary").click();
  const form = page.locator("[data-slot=delete-team] form");
  await expect(form.getByRole("checkbox")).not.toBeChecked();
  await form.getByRole("checkbox").check();
  await form.getByRole("button", { name: "Delete it" }).click();
  await expect(page).toHaveURL(/\/teams\?done=deleted$/);
  await expect(page.getByRole("list", { name: "Your teams" })).toHaveCount(0);
});

test("an unsubscribe link changes nothing until the button is pressed, and a bad one says so", async ({ page, request }) => {
  await page.goto("/email/unsubscribe?token=not-a-real-token-123");
  await expect(page.getByRole("button", { name: "Stop these emails" })).toBeVisible();
  await page.getByRole("button", { name: "Stop these emails" }).click();
  await expect(page.locator("[data-slot=unsubscribe]")).toContainText("This link is not valid.");
  // Mail providers' one-click post, with no cookie and no forgery token, reaches the same handler.
  const oneClick = await request.post("/email/unsubscribe?token=not-a-real-token-123", {
    form: { "List-Unsubscribe": "One-Click" },
  });
  expect(oneClick.status()).toBe(400);
});
