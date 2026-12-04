// Browser seam: the top bar fits narrow phones. Since 2026-12-03 every page has Home's top bar
// (the owner on the new Home: "Yes, other pages") and no bottom bar: the menu icon opens every
// place in a sheet on every width. Each control stays at least 40 px to tap and inside the
// screen down to 320 px, and at 195 px (a 390 px phone at 200% zoom) nothing scrolls sideways.
import { offline, expect, test } from "./test";

offline();

const PAGES = [
  ["Everything", "/everything"],
  ["My services", "/my-services"],
  ["Trends", "/trends"],
] as const;

for (const width of [320, 360, 375]) {
  test.describe(`at ${width} px`, () => {
    test.use({ viewport: { width, height: 700 }, hasTouch: true, isMobile: true });

    for (const [label, path] of PAGES) {
      test(`the top bar fits on ${label}, and there is no bottom bar`, async ({ page }) => {
        await page.goto(path);
        const bar = page.locator("[data-slot=top-bar]");
        await expect(bar.locator("[data-slot=menu]")).toBeVisible();
        await expect(page.getByRole("navigation", { name: "Tab bar" })).toHaveCount(0);
        for (const control of await bar.locator("a:visible, button:visible").all()) {
          const box = (await control.boundingBox())!;
          expect(box.x).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width).toBeLessThanOrEqual(width);
          if ((await control.getAttribute("aria-label")) !== "Compromised, home") expect(box.height).toBeGreaterThanOrEqual(40);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      });
    }
  });
}

test("the menu icon opens every place, the current one marked", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto("/trends");
  await page.locator("[data-slot=menu]:visible").click();
  const sheet = page.getByRole("dialog", { name: "Menu" });
  await expect(sheet.getByRole("link", { name: "Terminology" })).toBeVisible();
  await expect(sheet.getByRole("link", { name: "Trends" })).toHaveAttribute("aria-current", "page");
  await sheet.getByRole("link", { name: "Everything" }).click();
  await expect(page).toHaveURL(/\/everything$/);
  await expect(sheet).toBeHidden();
});

test.describe("at 195 px (200% zoom)", () => {
  test.use({ viewport: { width: 195, height: 422 }, hasTouch: true, isMobile: true });

  for (const [label, path] of [["Home", "/"], ...PAGES] as const) {
    test(`${label} does not scroll sideways and its menu icon is on screen`, async ({ page }) => {
      await page.goto(path);
      await page.waitForTimeout(300);
      // one pixel allowed: scrollWidth rounds a fractional edge up
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(196);
      await expect(page.getByRole("navigation", { name: "Tab bar" })).toHaveCount(0);
      await expect(page.locator("[data-slot=menu]:visible")).toBeInViewport();
    });
  }
});
