// Browser seam: the phone tab bar fits narrow phones (#14). Four items and Menu, each showing its
// name under its icon (the baseline audit, 2026-12-02: icons without words were guesswork), must
// sit inside the screen with a margin down to 320 px, each item still at least 36 px wide and
// 44 px tall to tap.
import { offline, expect, test } from "./test";

offline();

// The bar shows on every page below 1024px since #23 (Everything, My services, Trends, then Menu,
// which opens every place in a sheet), except Home since Figma concept A (2026-12-03): its top
// bar's menu icon opens the same sheet.
const PAGES = [
  ["Everything", "/everything"],
  ["My services", "/my-services"],
  ["Trends", "/trends"],
] as const;

for (const width of [320, 360, 375]) {
  test.describe(`at ${width} px`, () => {
    test.use({ viewport: { width, height: 700 }, hasTouch: true, isMobile: true });

    for (const [label, path] of PAGES) {
      test(`the tab bar fits with ${label} chosen`, async ({ page }) => {
        await page.goto(path);
        const bar = page.getByRole("navigation", { name: "Tab bar" });
        const chosen = bar.getByRole("link", { name: label });
        await expect(chosen).toHaveAttribute("aria-current", "page");
        await page.waitForTimeout(300);

        const tray = (await bar.locator(".tbb").boundingBox())!;
        expect(tray.x).toBeGreaterThanOrEqual(4);
        expect(tray.x + tray.width).toBeLessThanOrEqual(width - 4);
        for (const link of await bar.getByRole("link").all()) {
          const box = (await link.boundingBox())!;
          expect(box.width).toBeGreaterThanOrEqual(36);
          expect(box.height).toBeGreaterThanOrEqual(44);
        }
        // Every item's name is shown whole, not clipped.
        for (const name of await bar.locator(".tbb-name > span").all()) {
          await expect(name).toBeVisible();
          expect(await name.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
        }
      });
    }
  });
}

test("the tab bar's last item opens the whole menu", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto("/search?view=full");
  const bar = page.getByRole("navigation", { name: "Tab bar" });
  await expect(bar.getByRole("link")).toHaveCount(4);
  await bar.getByRole("button", { name: "Menu" }).click();
  await expect(page.getByRole("dialog", { name: "Menu" }).getByRole("link", { name: "Terminology" })).toBeVisible();
});

// At 200% zoom on a 390 px phone the page is 195 px wide (round 4 audit: Home laid out at 222 px
// and Menu fell off the bar): nothing scrolls sideways, and every item of the bar, its icon alone
// with its name for screen readers, stays on the screen.
test.describe("at 195 px (200% zoom)", () => {
  test.use({ viewport: { width: 195, height: 422 }, hasTouch: true, isMobile: true });

  for (const [label, path] of PAGES) {
    test(`${label} does not scroll sideways and the whole bar is on screen`, async ({ page }) => {
      await page.goto(path);
      await page.waitForTimeout(300);
      // one pixel allowed: scrollWidth rounds a fractional edge up (CI's fonts put Trends at 195.x)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(196);
      const bar = page.getByRole("navigation", { name: "Tab bar" });
      for (const link of await bar.getByRole("link").all()) {
        const box = (await link.boundingBox())!;
        expect(box.x + box.width).toBeLessThanOrEqual(195);
      }
      await expect(bar.getByRole("button", { name: "Menu" }).or(bar.getByRole("link", { name: "Menu" }))).toBeInViewport();
    });
  }
});

test("Home has no tab bar; at 195 px nothing scrolls sideways and its menu icon is on screen", async ({ page }) => {
  await page.setViewportSize({ width: 195, height: 422 });
  await page.goto("/");
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(196);
  await expect(page.getByRole("navigation", { name: "Tab bar" })).toHaveCount(0);
  await expect(page.locator("[data-slot=menu]")).toBeInViewport();
});
