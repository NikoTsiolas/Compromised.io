// Browser seam: accounts (#24), end to end through the designed sign-in and My services screens
// (#23). A reader asks for a
// link, the API's development mail sink writes the email to a file (no email is ever sent), the
// reader opens the link, signs in, keeps a service and sees the incidents involving it. Checks
// the session cookie is out of reach of scripts, the page is never cached, and another site
// cannot change the account.
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

import { mailSinkDir } from "./env";
import { expect, offline, test, type Page } from "./test";

offline();

const SESSION = "__Host-compromised-session";
/** Services whose seeded incidents are enough for a row of their own (three or more beyond the
 * featured incident and Latest). */
const CURATED = ["Microsoft", "Slack", "Adobe", "Cisco", "Fortinet"];

async function linkFor(address: string): Promise<string> {
  for (let attempt = 0; attempt < 50; attempt++) {
    const names = await readdir(mailSinkDir).catch(() => [] as string[]);
    for (const name of names.sort().reverse()) {
      const message = JSON.parse(await readFile(join(mailSinkDir, name), "utf8"));
      if (message.to === address) {
        const found = /http:\/\/\S+\/sign-in\/link#token=[A-Za-z0-9_-]+/.exec(message.text);
        if (found) return found[0];
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`no sign-in email for ${address}`);
}

async function askForLink(page: Page, address: string) {
  await page.goto("/sign-in");
  await page.getByLabel("Email address").fill(address);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page.getByRole("status")).toContainText("Check your email");
}

test("a reader signs in by emailed link, keeps a service and sees its incidents", async ({
  page,
  context,
}) => {
  const address = `reader-${Date.now()}@example.com`;
  await askForLink(page, address);

  await page.goto(await linkFor(address));
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/my-services/);
  await expect(page.getByTestId("account-email")).toHaveText(address);
  const session = (await context.cookies()).find((c) => c.name === SESSION);
  expect(session).toMatchObject({ httpOnly: true, secure: true, sameSite: "Lax", path: "/" });
  expect(await page.evaluate(() => document.cookie)).not.toContain("compromised-session");

  await page.getByLabel("Add a service").fill("Microsoft");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("list", { name: "Your services", exact: true })).toContainText("Microsoft");
  // Microsoft includes Windows, as in the lookup.
  await expect(
    page.getByRole("list", { name: "Incidents involving your services" }).getByRole("link"),
  ).not.toHaveCount(0);
  await expect(page.getByRole("list", { name: "Incidents involving your services" })).toContainText(
    "Windows",
  );

  // The menu's foot says the reader is signed in, and the first page reads their feed.
  await expect(page.getByRole("link", { name: "Your account" }).first()).toBeAttached();

  const answer = await page.request.get("/my-services");
  expect(answer.headers()["cache-control"]).toContain("no-store");

  // Another site's form cannot change the account, even with the cookie.
  const forged = await page.request.post("/api/account/add-service", {
    form: { name: "Forged", csrf: "x" },
    headers: { origin: "https://attacker.example" },
    maxRedirects: 0,
  });
  expect(forged.status()).toBe(403);
  // From this site but without the page's token, the API refuses it.
  await page.request.post("/api/account/add-service", {
    form: { name: "No token" },
    headers: { origin: new URL(page.url()).origin },
    maxRedirects: 0,
  });
  await page.reload();
  await expect(page.getByRole("list", { name: "Your services", exact: true })).not.toContainText("Forged");
  await expect(page.getByRole("list", { name: "Your services", exact: true })).not.toContainText("No token");

  await page.getByRole("button", { name: "Remove Microsoft" }).click();
  await expect(page.getByText("None yet.")).toBeVisible();

  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  // Signing out lands on the first page; going on before it does races that redirect.
  await page.waitForURL(/\/$/);
  await page.goto("/my-services");
  await expect(page.getByRole("link", { name: "Sign in to keep them on every device" })).toBeVisible();
});

test("a link opened in another browser asks for the address it was sent to", async ({
  page,
  browser,
}) => {
  const address = `phone-${Date.now()}@example.com`;
  await askForLink(page, address);
  const link = await linkFor(address);

  const other = await browser.newContext();
  const phone = await other.newPage();
  await phone.goto(link);
  await phone.getByRole("button", { name: "Sign in" }).click();
  await expect(phone.getByText("asked for in a different browser")).toBeVisible();
  await phone.getByLabel("Email address").fill(address);
  await phone.getByRole("button", { name: "Sign in" }).click();

  await expect(phone.getByTestId("account-email")).toHaveText(address);
  await other.close();
});

test("the site stays readable signed out, and the menu offers sign-in calmly", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Latest" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "For your services" })).toHaveCount(0);
  await page.goto("/my-services");
  await expect(page.getByRole("link", { name: "Sign in to keep them on every device" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in" }).first()).toHaveAttribute("href", "/sign-in");
  // The old profile address leads to sign-in.
  await page.goto("/account");
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(page.getByText("We use your address only to send sign-in links. No password.")).toBeVisible();
});

test("signed in with services, the first page leads with the reader's own feed", async ({ page }) => {
  const address = `curated-${Date.now()}@example.com`;
  await askForLink(page, address);
  await page.goto(await linkFor(address));
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByTestId("account-email")).toHaveText(address);
  for (const name of CURATED) {
    await page.getByLabel("Add a service").fill(name);
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByRole("list", { name: "Your services", exact: true })).toContainText(name);
  }

  // The Home prototype (2026-12-03): the first box shows the account's services, and the stories
  // for them say which of the reader's services they touch.
  await page.goto("/");
  const services = page.locator("[data-slot=services-box]");
  await expect(services).toHaveAttribute("data-mode", "board");
  for (const name of CURATED) await expect(services.getByRole("list", { name: "Your services" })).toContainText(name);
  await expect(page.getByRole("region", { name: "For your services this week", exact: true })).toBeVisible();
});
