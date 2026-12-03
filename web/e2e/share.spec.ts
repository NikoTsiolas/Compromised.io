// Browser seam: sharing an incident and the shared link (v1 layouts, #29, mock F; the owner,
// 2026-12-02: a shared link shows the summary, the to-do, the way to the article, and who shared
// it by default, with an option to share anonymously), and My services' name for shared links
// and the steps a reader has started. Seeded as feed.spec.ts.
import type { Browser } from "@playwright/test";

import { servePublisherImages } from "./images";
import { signInWith } from "./sign-in";
import { expect, offline, test, type Page } from "./test";

offline();

const ONEPASSWORD = "1Password customer data stolen after employee GitHub account breach";

async function openOnePassword(page: Page) {
  await page.goto("/everything");
  await page.getByRole("heading", { name: ONEPASSWORD, exact: true }).first().getByRole("link").click();
  await expect(page).toHaveURL(/\/events\/\d+$/);
}

async function setName(page: Page, name: string) {
  await page.goto("/my-services");
  await page.getByLabel("Display name").fill(name);
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.getByLabel("Display name")).toHaveValue(name);
}

/** Makes a link through the share sheet and returns it. */
async function share(page: Page, anonymously: boolean): Promise<string> {
  await page.locator("[data-slot=share]").click();
  const sheet = page.locator("[data-slot=share-sheet]");
  if (anonymously) await sheet.getByLabel(/Share anonymously/).check();
  await sheet.getByRole("button", { name: "Copy link" }).click();
  await expect(page.locator("[data-slot=actions] [role=status]")).toHaveText("Link copied");
  return page.evaluate(() => navigator.clipboard.readText());
}

async function stranger(browser: Browser): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await servePublisherImages(page);
  return page;
}

test("shared by name: the link says who sent it and opens the summary, the verdict, the steps and the reports", async ({ page, context, browser }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await signInWith(page);
  await setName(page, "Sam Tester");
  await openOnePassword(page);
  await page.locator("[data-slot=share]").click();
  // The name is the default.
  await expect(page.locator("[data-slot=share-sheet]").getByLabel(/Shared by Sam Tester/)).toBeChecked();
  await page.keyboard.press("Escape");
  const url = await share(page, false);
  expect(url).toMatch(/\/s\/[A-Za-z0-9_-]{16,}$/);

  const other = await stranger(browser);
  await other.goto(url);
  await expect(other.locator("[data-slot=shared-by]")).toContainText(/^Shared with you by Sam Tester/);
  await expect(other.getByRole("heading", { level: 1 })).toContainText("1Password");
  await expect(other.locator("[data-slot=verdict]")).toBeVisible();
  // a picture (photo or tile), and how sure it is under the headline (round 4 audit)
  await expect(other.locator("[data-slot=tile]").first()).toBeAttached();
  await expect(other.locator("[data-slot=shared-sure]")).toContainText(/^How sure: .+, \d+ of 100$/);
  await expect(other.locator("[data-section=event-do]").getByRole("checkbox").first()).toBeVisible();
  await expect(other.getByRole("group", { name: "Evidence" }).getByRole("link").first()).toHaveAttribute("href", /^https:\/\//);
  await expect(other.getByRole("link", { name: /The full incident/ })).toHaveAttribute("href", /^\/events\/\d+$/);
  // Kept out of search results.
  await expect(other.locator('head meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
});

test("shared anonymously, the link names no one", async ({ page, context, browser }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await signInWith(page);
  await setName(page, "Kim Tester");
  await openOnePassword(page);
  const url = await share(page, true);
  const other = await stranger(browser);
  await other.goto(url);
  await expect(other.locator("[data-slot=shared-by]")).toContainText(/^Shared with youCompromised/);
  await expect(other.locator("main")).not.toContainText("Kim Tester");
});

test("with no display name, the sheet asks for one in place, and then the link can carry it", async ({ page }) => {
  await signInWith(page);
  await openOnePassword(page);
  await page.locator("[data-slot=share]").click();
  const sheet = page.locator("[data-slot=share-sheet]");
  await expect(sheet.getByLabel(/Shared by you/)).toBeDisabled();
  await expect(sheet.getByLabel(/Share anonymously/)).toBeChecked();
  await sheet.getByLabel("Your name on shared links").fill("Robin");
  await sheet.getByRole("button", { name: "Use this name" }).click();
  await expect(sheet.getByLabel(/Shared by Robin/)).toBeChecked();
});

test("an unknown share link is a not-found page", async ({ page }) => {
  await page.goto("/s/not-a-real-share-token-0000");
  await expect(page.getByText("This shared link has ended")).toBeVisible();
  await expect(page.locator("[data-slot=shared-by]")).toHaveCount(0);
});

test("My services lists the incidents whose steps the reader has started", async ({ page }) => {
  // (listed per service, so the reader keeps 1Password)
  await signInWith(page, ["1Password"]);
  await openOnePassword(page);
  const saved = page.waitForResponse((r) => new URL(r.url()).pathname === "/api/engage" && r.ok());
  await page.locator("[data-section=event-do]").getByRole("checkbox").first().click();
  await saved;
  await expect(page.locator("[data-section=event-do]").getByRole("checkbox").first()).toHaveAttribute("aria-checked", "true");
  await page.goto("/my-services");
  const ticked = page.locator("[data-slot=ticked]");
  await expect(ticked).toContainText(ONEPASSWORD);
  await expect(ticked).toContainText(/1 of \d+ done/);
});
