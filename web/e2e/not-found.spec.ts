// Browser seam: addresses that lead nowhere (three audits of 2026-12-02: the framework's bare white
// 404 had no menu and no way back). Inside the shell, with search, the themes and Home.
import { expect, offline, test } from "./test";

offline();

test("an unknown address has the site's own not-found page, with a way on", async ({ page }) => {
  await page.goto("/no-such-page-here");
  const here = page.locator("main:visible [data-slot=not-found]");
  await expect(here.getByRole("heading", { level: 1 })).toHaveText("This page isn’t here");
  await expect(here.getByRole("searchbox", { name: "Search incidents" })).toBeVisible();
  await expect(here.getByRole("list", { name: "Themes" }).getByRole("link")).toHaveCount(6);
  await expect(page.getByRole("navigation").first()).toBeVisible();
  await here.getByRole("link", { name: "Go to Home" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("an unknown theme is not found, and /t on its own is Everything", async ({ page }) => {
  await page.goto("/t/no-such-theme");
  await expect(page.locator("main:visible [data-slot=not-found]")).toBeVisible();
  await page.goto("/t");
  await expect(page).toHaveURL(/\/everything$/);
});

test("an ended or mistyped shared link says so", async ({ page }) => {
  await page.goto("/s/not-a-real-share-token-0000");
  await expect(page.locator("main:visible [data-slot=not-found]").getByRole("heading", { level: 1 })).toHaveText("This shared link has ended");
});
