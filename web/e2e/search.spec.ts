// Browser seam: search and filters (#10), from the header on desktop and on a phone. Seed: the
// real BleepingComputer, Security Affairs and The Hacker News captures plus synthetic items
// (playwright.config.ts). Since the baseline audit of 2026-12-02: a count, compact rows, filters
// in the site's own words (themes, how sure, preset dates), and a no-results state with a way on.

import { offline, expect, test, type Page } from "./test";

offline();

const ONEPASSWORD =
  "1Password customer data stolen after employee GitHub account breach";
const FLIGHT_CENTRE =
  "Australia’s Flight Centre Data Breach Exposes Customer Records and Passport Details";

const results = (page: Page) => page.getByRole("region", { name: "Search results" });
const headlines = (page: Page) => results(page).locator("[data-slot=result-headline]");

test("the header search opens the results for the query, with a count", async ({ page }) => {
  // the top bar's search icon (every page's since 2026-12-03, as Figma concept A draws it) opens
  // the search page, its field ready
  await page.goto("/everything");
  await page.locator("[data-slot=top-bar]").getByRole("link", { name: "Search" }).click();
  await expect(page).toHaveURL(/\/search$/);
  await page.getByRole("searchbox", { name: "Search incidents" }).fill("1Password");
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/\/search\?q=1Password$/);
  await expect(headlines(page)).toHaveText([ONEPASSWORD]);
  await expect(results(page).locator("[data-slot=result-count]")).toHaveText("1 result for “1Password”.");
  // How sure, in the cards' own words, and a date written as the site writes dates.
  await expect(results(page).getByRole("article")).toContainText("Reported by 3 news outlets");
  await expect(results(page).getByRole("article")).toContainText(/\d{1,2} [A-Z][a-z]{2} \d{4}/);
  // The query stays in the page's own field, ready to refine.
  await expect(page.getByRole("searchbox", { name: "Search incidents" })).toHaveValue("1Password");
});

test("filters use the site's words and combine with the query and with each other", async ({ page }) => {
  await page.goto("/search?q=breach");
  await expect(headlines(page)).toContainText([FLIGHT_CENTRE, ONEPASSWORD]);

  // The six themes the menu shows (those with a list), not the API's fourteen categories.
  const theme = page.getByLabel("Theme", { exact: true });
  await expect(theme.locator("option")).toContainText(["Every theme", "Data breaches", "Ransomware"]);
  await expect(page.getByLabel("How sure", { exact: true }).locator("option")).toContainText([
    "Any",
    "Confirmed by the company",
    "Reported by news outlets",
  ]);
  await theme.selectOption({ label: "Data breaches" });
  await expect(page).toHaveURL(/tab=breaches/);

  // The publisher waits under More filters.
  await page.getByRole("button", { name: /^More filters/ }).click();
  await page.getByLabel("Reported by", { exact: true }).selectOption({ label: "The Hacker News" });
  await expect(page).toHaveURL(/source=thehackernews/);
  await expect(headlines(page)).toHaveText([ONEPASSWORD]);

  // Dates are preset ranges, never the browser's mm/dd/yyyy field.
  await expect(page.locator("input[type=date]")).toHaveCount(0);
  await page.getByLabel("When", { exact: true }).selectOption({ label: "Last 7 days" });
  await expect(page).toHaveURL(/within=7/);

  await page.getByRole("link", { name: "Clear filters" }).first().click();
  await expect(page).toHaveURL(/\/search\?q=breach$/);
  await expect(headlines(page)).toContainText([FLIGHT_CENTRE, ONEPASSWORD]);
});

test("dates that came in the address are kept and shown as the site writes them", async ({ page }) => {
  await page.goto("/search?q=breach&source=thehackernews&to=2026-11-01");
  await expect(page.getByLabel("When", { exact: true })).toHaveValue("custom");
  await expect(page.getByLabel("When", { exact: true }).locator("option:checked")).toHaveText("Until 1 Nov 2026");
  // A range that ends before the breaches leaves nothing, and the page says what to try.
  const none = results(page).locator("[data-slot=no-results]");
  await expect(none.getByRole("heading", { level: 2 })).toHaveText("Nothing matches “breach”");
  await expect(none.getByRole("link", { name: "Clear filters" })).toHaveAttribute("href", "/search?q=breach");
  await expect(none.getByRole("list", { name: "Themes" }).getByRole("link").first()).toHaveAttribute("href", /^\/t\//);
  await expect(none.getByRole("link", { name: "See every incident" })).toHaveAttribute("href", "/everything");
});

test("search covers incidents kept out of every list, with no jargon note", async ({ page }) => {
  // A fixed flaw nobody is exploiting is in no list; it is still an incident a reader may look up.
  const outOfFeed = "[Synthetic test item] Windows flaw fixed in security update";
  await page.goto(`/search?q=${encodeURIComponent("Windows flaw fixed")}`);
  await expect(headlines(page).filter({ hasText: outOfFeed })).toHaveCount(1);
  await expect(results(page)).not.toContainText("Not shown in the incident log");
});

test("hostile text in the query is searched as text and shown as text", async ({ page }) => {
  const hostile = `<img src=x onerror="document.title='owned'"> ' OR 1=1 --`;
  await page.goto(`/search?q=${encodeURIComponent(hostile)}`);
  await expect(results(page).locator("[data-slot=no-results]")).toBeVisible();
  await expect(page.getByRole("searchbox", { name: "Search incidents" })).toHaveValue(hostile);
  expect(await page.title()).not.toBe("owned");
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

  test("the filters fold behind one button, so the first result shows in the first screen", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("banner").getByRole("link", { name: "Search" }).click();
    await expect(page).toHaveURL(/\/search$/);

    const field = page.getByRole("searchbox", { name: "Search incidents" });
    await field.fill("Flight Centre");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await expect(page).toHaveURL(/q=Flight\+Centre/);
    await expect(headlines(page)).toHaveText([FLIGHT_CENTRE]);
    await expect(page.getByLabel("How sure", { exact: true })).toBeHidden();
    await expect(results(page).getByRole("article").first()).toBeInViewport();

    await page.locator("[data-slot=filters-toggle]").click();
    await page.getByLabel("How sure", { exact: true }).selectOption({ label: "Reported by news outlets" });
    await expect(page).toHaveURL(/status=reported/);
    await expect(page.locator("[data-slot=filters-toggle]")).toHaveText("Filters · 1 on");
    await expect(headlines(page)).toHaveText([FLIGHT_CENTRE]);

    // Nothing runs off the side of the screen.
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test("Trending lists ranked events in place on the first page, or says nothing is trending", async ({ page }) => {
  // The categories live in the first page's sidebar since the Feed went (#19).
  await page.goto("/?tab=trending");
  await expect(page).toHaveURL(/\/everything\?.*sort=trending/);
  await expect(page.getByRole("navigation", { name: "Order" }).getByRole("link", { name: "Trending" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  // Trending depends on the clock (the last 72 hours), so either state is right here; the API
  // seam checks the order (api/tests/api/test_trending.py).
  await expect(
    page.getByRole("list", { name: "Everything" }).getByRole("article").first().or(page.getByText(/^Nothing yet/)),
  ).toBeVisible();
});
