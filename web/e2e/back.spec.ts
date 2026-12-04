// Browser seam: the way back from an inner page (the owner, 2026-12-02: "add good back buttons
// and such for the sections back"). One control in the header: the browser's own Back when the
// reader came from within the site (the list they were in, at their scroll position), a link to
// the page's parent when they arrived from outside.
import { servePublisherImages } from "./images";
import { offline, expect, test, type Page } from "./test";

offline();

/** The back control the reader sees (Next keeps the previous page hidden in the document). */
const back = (page: Page) => page.locator("[data-slot=back]:visible");

test("from a list, Back returns to it at the same place, even after ticking a step on the incident", async ({ page }) => {
  await page.goto("/everything");
  const headings = page.getByRole("main").getByRole("heading", { level: 3 });
  await expect(headings.first()).toBeVisible();
  await expect(back(page)).toHaveCount(0);

  const last = headings.last();
  await last.scrollIntoViewIfNeeded();
  const scrolled = await page.evaluate(() => window.scrollY);
  expect(scrolled).toBeGreaterThan(200);

  await last.getByRole("link").click();
  await page.waitForURL(/\/events\/\d+$/);
  await expect(back(page)).toHaveAccessibleName("Back to Everything");

  // Ticking a step changes nothing in the address, so it never becomes a step Back has to undo.
  const box = page.locator("[data-section=event-do]").getByRole("checkbox").first();
  if (await box.count()) await box.click();

  await back(page).click();
  await expect(page).toHaveURL(/\/everything$/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scrolled - 40);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(scrolled + 40);

  // The browser's own Forward and Back agree with it.
  await page.goForward();
  await expect(page).toHaveURL(/\/events\/\d+$/);
  await expect(back(page)).toHaveAccessibleName("Back to Everything");
  await page.goBack();
  await expect(page).toHaveURL(/\/everything$/);
});

test("it is a link reached by keyboard, and Enter goes back", async ({ page }) => {
  await page.goto("/");
  // Home's places are in its menu (Figma concept A, 2026-12-03)
  await page.locator("[data-slot=menu]").click();
  await page.getByRole("dialog", { name: "Menu" }).getByRole("link", { name: "Trends" }).click();
  await page.waitForURL(/\/trends$/);
  await expect(back(page)).toHaveAccessibleName("Back to Home");
  await back(page).focus();
  await expect(back(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/$/);
});

test("a shared link with no history leads back to the page's parent", async ({ context }) => {
  // each address opened in a tab of its own, as a shared link is
  const open = async (path: string) => {
    const page = await context.newPage();
    await servePublisherImages(page);
    await page.goto(path);
    await page.waitForFunction(() => document.documentElement.dataset.hydrated !== undefined);
    return page;
  };
  const trends = await open("/trends");
  await expect(back(trends)).toHaveAccessibleName("Back to Home");
  await expect(back(trends)).toHaveAttribute("href", "/");

  const filtered = await open("/everything?company=1Password");
  await expect(back(filtered)).toHaveAccessibleName("Back to Everything");
  await expect(back(filtered)).toHaveAttribute("href", "/everything");

  const signIn = await open("/sign-in");
  await expect(back(signIn)).toHaveAccessibleName("Back to Home");
  await back(signIn).click();
  await expect(signIn).toHaveURL(/\/$/);
  await expect(back(signIn)).toHaveCount(0);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("Back is a round button beside the menu, named for where it leads", async ({ page }) => {
    await page.goto("/terminology");
    const control = back(page);
    await expect(control).toHaveAccessibleName("Back to Home");
    const box = (await control.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(40);
    expect(box.height).toBeGreaterThanOrEqual(40);
    expect(box.x).toBeLessThan(100); // beside the menu icon
  });
});
