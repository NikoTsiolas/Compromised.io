// Browser seam: the text pages the baseline audit of 2026-12-02 found half empty (#15 to #17,
// #24): Terminology in groups with the trust words and verdicts drawn as the cards draw them,
// About with how it works and what it sends, and sign-in with its one filled button, what an
// account does beside it, and "Check your email" naming the address it went to.
import { expect, offline, test } from "./test";

offline();

test("Terminology: three groups to jump between, trust words and verdicts as the cards show them", async ({ page }) => {
  await page.goto("/terminology");
  const jump = page.getByRole("navigation", { name: "On this page" });
  await expect(jump.getByRole("link")).toHaveText(["Words in reports", "How sure a report is", "The verdicts"]);
  for (const name of ["Words in reports", "How sure a report is", "The verdicts"]) {
    await expect(page.getByRole("heading", { level: 2, name })).toBeVisible();
  }
  await expect(page.locator("#attacker-claim dt")).toHaveText("Claimed by attackers, not confirmed");
  await expect(page.locator("#verdicts").locator("xpath=..").locator("[data-slot=verdict-tag]")).toHaveText([
    "Act now",
    "Worth checking",
    // the API's order (docs/api-incident-substance.md section 9)
    "Not enough known yet",
    "No action needed",
  ]);
  await expect(page.getByRole("main")).not.toContainText(/you (are|were) (affected|compromised|exposed|safe)/i);
});

test("About says how it works and what it sends, including email and workplaces", async ({ page }) => {
  await page.goto("/about");
  await expect(page.getByRole("heading", { level: 2, name: "How it works" })).toBeVisible();
  const sends = page.getByRole("region", { name: "What it sends, and only when you ask" });
  await expect(sends).toContainText("Email alerts");
  await expect(sends).toContainText("A weekly email");
  await expect(sends).toContainText("For a workplace");
  await expect(page.locator("#accounts")).toBeVisible();
});

test("sign-in has one filled button and says what an account does", async ({ page }) => {
  await page.goto("/sign-in");
  const button = page.getByRole("button", { name: "Email me a sign-in link" });
  expect(await button.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
  await expect(page.locator("[data-slot=account-for]")).toContainText("What an account does");
});

test("Check your email names the address, masked, and says where else to look", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email address").fill(`kim-${Date.now()}@example.com`);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page).toHaveURL(/\/sign-in\?sent=1$/);
  const status = page.getByRole("status");
  await expect(status.getByRole("heading", { level: 1 })).toHaveText("Check your email");
  await expect(status.locator("[data-slot=sent-to]")).toContainText("k•••@example.com");
  // The heading is not repeated as the first sentence.
  await expect(status.locator("[data-slot=sent-to]")).not.toContainText("Check your email");
  await expect(page.locator("[data-slot=no-link]")).toContainText("spam");
  // The address is never in the address bar.
  expect(page.url()).not.toContain("example.com");
});
