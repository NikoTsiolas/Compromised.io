// Browser seam: the phone tab bar fits narrow phones (#14). Four items, the chosen one showing
// its name, must sit inside the screen with a margin down to 320 px, each item still at least
// 36 px wide and 44 px tall to tap. The design (icons, the open chosen item, the sliding tile)
// is unchanged.
import { offline, expect, test } from "./test";

offline();

// The bar shows on every page below 1024px since #23: Home, Everything, My services, Trends,
// then Menu, which opens every place in a sheet.
const PAGES = [
  ["Home", "/"],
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
        // Let the chosen item finish opening.
        await expect
          .poll(async () => (await chosen.boundingBox())?.width ?? 0, { timeout: 3000 })
          .toBeGreaterThan(70);
        await page.waitForTimeout(700);

        const tray = (await bar.locator(".tbb").boundingBox())!;
        expect(tray.x).toBeGreaterThanOrEqual(4);
        expect(tray.x + tray.width).toBeLessThanOrEqual(width - 4);
        for (const link of await bar.getByRole("link").all()) {
          const box = (await link.boundingBox())!;
          expect(box.width).toBeGreaterThanOrEqual(36);
          expect(box.height).toBeGreaterThanOrEqual(44);
        }
        // The chosen item's name is shown whole, not clipped.
        const name = chosen.locator(".tbb-name > span");
        expect(await name.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      });
    }
  });
}

test("the tab bar's last item opens the whole menu", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto("/search");
  const bar = page.getByRole("navigation", { name: "Tab bar" });
  await expect(bar.getByRole("link")).toHaveCount(4);
  await bar.getByRole("button", { name: "Menu" }).click();
  await expect(page.getByRole("dialog", { name: "Menu" }).getByRole("link", { name: "Terminology" })).toBeVisible();
});
