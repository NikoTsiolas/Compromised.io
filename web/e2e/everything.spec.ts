// Browser seam: Everything holds every incident we track (round 1 desktop audit: it said "Every
// incident we track" but stopped at 31 and left out attacker claims). It pages by 48 with "Show
// more", which adds the next posts under those already read and keeps the reader's place.
import { expect, offline, test } from "./test";

offline();

const cards = "main [data-slot=card]";

test("Everything pages through every incident with Show more", async ({ page }) => {
  await page.goto("/everything");
  await expect(page.locator("main")).toContainText("Attackers' own claims are included and marked as claims.");
  const first = await page.locator(cards).count();
  const more = page.locator("[data-slot=more]").getByRole("link", { name: /^Show \d+ more$/ });
  if (first < 48) {
    await expect(more).toHaveCount(0);
    return;
  }
  expect(first).toBe(48);
  await more.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => scrollY);
  await more.click();
  await expect(page).toHaveURL(/\/everything\?shown=96$/);
  await expect.poll(() => page.locator(cards).count()).toBeGreaterThan(48);
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(before / 2);
});

test("an attacker's claim in Ransomware is in Everything too, marked as a claim", async ({ page }) => {
  await page.goto("/t/ransomware");
  const claim = page.locator(cards).filter({ hasText: /^.*Claimed by/ }).first();
  if (!(await claim.count())) test.skip(true, "no attacker claim in this database");
  const headline = (await claim.locator("h3").textContent())!.trim();
  await page.goto("/everything?shown=2000");
  const there = page.locator(cards).filter({ has: page.getByRole("heading", { name: headline, exact: true }) }).first();
  await expect(there).toBeVisible();
  await expect(there.locator("[data-slot=sure]")).toContainText("Claimed by");
});

test("a nonsense page size falls back to the first page", async ({ page }) => {
  const response = await page.goto("/everything?shown=nonsense");
  expect(response?.status()).toBe(200);
  expect(await page.locator(cards).count()).toBeLessThanOrEqual(48);
});
