// Browser seam: Home for a first-time and a returning reader, and the service picker (v1 layouts,
// #29, mocks A, B and C; the owner, 2026-12-02: Home for a returning reader leads with their
// services and their state; the picker is its own page, reached from one slim prompt). Seeded as
// feed.spec.ts: the real 1Password story has general guidance and a verdict for its customers.
import { signInWith } from "./sign-in";
import { expect, offline, test } from "./test";

offline();

const VERDICT = /^(Act now|Worth checking|No action needed|Not enough known yet)$/;

test("a first visit gets one slim prompt into the picker, and nothing about anyone's services", async ({ page }) => {
  await page.goto("/home-classic");
  const prompt = page.locator("[data-slot=first-visit]");
  await expect(prompt).toContainText("See the apps and shops you use first");
  await expect(prompt).toContainText("no account needed");
  await expect(page.locator("[data-slot=your-home]")).toHaveCount(0);
  await prompt.getByRole("link", { name: "Choose your services" }).click();
  await expect(page).toHaveURL(/\/services$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("What do you use?");
});

test("signed out, the picker keeps choices in this browser and Home then leads with them", async ({ page }) => {
  await page.goto("/services");
  // the API lists the catalog in its own order, so find the name first
  await page.getByRole("searchbox", { name: /companies and apps/ }).fill("1Password");
  const tile = page.getByRole("list", { name: "Companies and apps" }).getByRole("button", { name: "1Password", exact: true });
  await tile.click();
  await expect(tile).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("list", { name: "Chosen services" })).toContainText("1Password");
  await expect(page.locator("[data-slot=chosen-count]")).toHaveText("1");

  // A name the catalog does not know is added as typed.
  await page.getByRole("searchbox", { name: /companies and apps/ }).fill("Acme Payroll");
  await page.locator("[data-slot=add-typed]").click();
  await expect(page.getByRole("list", { name: "Chosen services" })).toContainText("Acme Payroll");

  await page.reload();
  await page.getByRole("searchbox", { name: /companies and apps/ }).fill("1Password");
  await expect(page.getByRole("list", { name: "Companies and apps" }).getByRole("button", { name: "1Password", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.locator("[data-slot=done]").click();
  await expect(page).toHaveURL(/\/$/);
  // the Home before the prototype, kept at /home-classic while the owner compares
  await page.goto("/home-classic");

  // Home: each service and its state, then the incident that asks something of it, its next step,
  // and For you with its reasons.
  const glance = page.locator("[data-slot=glance]");
  const onePassword = glance.locator("[data-slot=service]", { hasText: "1Password" });
  await expect(onePassword.locator("[data-slot=verdict-tag]")).toHaveText(VERDICT);
  await expect(glance.locator("[data-slot=service]", { hasText: "Acme Payroll" })).toContainText("No reports in our log");
  await expect(page.locator("[data-slot=first-visit]")).toHaveCount(0);

  const lead = page.locator("[data-slot=lead]");
  await expect(lead).toContainText("1Password, one of your services, has an incident.");
  await expect(lead.locator("[data-slot=next-step]")).toContainText(/^Next: /);
  await expect(lead.getByRole("link", { name: /^(Start|Continue)$/ })).toHaveAttribute("href", /^\/events\/\d+#event-do-part$/);
  // Never a statement that the reader was hit.
  // (A step that asks the reader to check what the company says is an instruction, not that.)
  await expect(page.getByRole("main")).not.toContainText(/(?<!says )you (are|were|may be) (affected|compromised|exposed)/i);

  // Ticking the step on the incident moves Home's next step on.
  const first = (await lead.locator("[data-slot=next-step] p").first().textContent())!.replace(/^Next: /, "");
  await lead.getByRole("link", { name: /^(Start|Continue)$/ }).click();
  const step = page.locator("[data-section=event-do]").getByRole("listitem").filter({ hasText: first }).getByRole("checkbox");
  await step.click();
  await page.goto("/home-classic");
  await expect(page.locator("[data-slot=lead] [data-slot=next-step]")).not.toContainText(first);
});

test("signed in, the picker keeps choices on the account, and Home reads them from there", async ({ page }) => {
  await signInWith(page);
  await page.goto("/services");
  await expect(page.locator("[data-slot=chosen]")).toContainText("Kept on your account.");
  // the API lists the catalog in its own order, so find the name first
  await page.getByRole("searchbox", { name: /companies and apps/ }).fill("1Password");
  const tile = page.getByRole("list", { name: "Companies and apps" }).getByRole("button", { name: "1Password", exact: true });
  await tile.click();
  await expect(tile).toHaveAttribute("aria-pressed", "true");
  // Kept on the account, not in this browser.
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole("searchbox", { name: /companies and apps/ }).fill("1Password");
  await expect(page.getByRole("list", { name: "Companies and apps" }).getByRole("button", { name: "1Password", exact: true })).toHaveAttribute("aria-pressed", "true");

  await page.goto("/home-classic");
  await expect(page.locator("[data-slot=glance] [data-slot=service]", { hasText: "1Password" })).toBeVisible();
  await expect(page.locator("[data-slot=for-you], [data-slot=lead]").first()).toBeVisible();

  // Taking it off empties Home's part again.
  await page.goto("/services");
  await page.getByRole("button", { name: "Remove 1Password" }).click();
  await expect(page.locator("[data-slot=chosen-count]")).toHaveText("0");
  await page.goto("/home-classic");
  await expect(page.locator("[data-slot=first-visit]")).toBeVisible();
});

test("cards and Latest show each incident's verdict as a mark and a word on Home's ink pill, never a tinted fill", async ({ page }) => {
  await page.goto("/home-classic");
  const tags = page.locator("main [data-slot=verdict-tag]");
  await expect(tags.first()).toBeVisible();
  for (const tag of (await tags.all()).slice(0, 6)) {
    await expect(tag).toHaveText(VERDICT);
    // Home's pill since 2026-12-03: ink, never the level's hue behind the word
    expect(await tag.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(14, 17, 23)");
  }
});
