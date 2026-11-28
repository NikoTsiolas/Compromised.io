// Browser seam: no main page throws (#18). A report on 2026-11-28 showed "Failed to execute
// 'getComputedStyle' on 'Window': parameter 1 is not of type 'Element'" from an inline script on
// the first page; it could not be reproduced, and none of the site's own inline scripts (the
// theme's, the widget order's) calls getComputedStyle. This test fails on any uncaught error on
// the main pages, in both themes, and through the first page's interactions.
import { offline, expect, test, type Page } from "./test";

offline();

const PAGES = ["/", "/?tab=research", "/search?q=breach", "/lookup", "/how-we-score"];

function watch(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`${page.url()}: ${e.message}`));
  return errors;
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`no main page throws in the ${colorScheme} theme`, async ({ browser }) => {
    const context = await browser.newContext({ colorScheme });
    const page = await context.newPage();
    const errors = watch(page);
    for (const path of PAGES) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
    }
    // An event page, reached as a reader reaches it.
    await page.goto("/");
    await page.getByRole("list", { name: "Incidents" }).getByRole("article").first().getByRole("heading").getByRole("link").click();
    await page.waitForURL(/\/events\/\d+/);
    await page.waitForLoadState("networkidle");
    expect(errors).toEqual([]);
    await context.close();
  });
}

test("the first page's controls run without an uncaught error", async ({ page }) => {
  const errors = watch(page);
  await page.goto("/");
  await page.getByRole("switch", { name: "Dark theme" }).click();
  await page.getByRole("switch", { name: "Dark theme" }).click();
  await page.getByRole("button", { name: "Stand the days up as bars" }).click();
  await page.getByRole("button", { name: "Flat calendar" }).click();
  await page.getByRole("button", { name: "Open the map", exact: true }).click();
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.waitForTimeout(500);
  expect(errors).toEqual([]);
});
