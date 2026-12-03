// Browser seam: addresses that lead nowhere (baseline audit 2026-12-02, #1; round 1 phone audit:
// an old shared link ended on the framework's bare 404 with no way on). Each is a page inside the
// shell: the menu, the way back, search and the theme switch, one plain sentence, and Home.
import { expect, offline, test, type Page } from "./test";

offline();

async function expectShell(page: Page) {
  await expect(page.locator("[data-slot=side-menu]")).toBeAttached();
  await expect(page.getByRole("search", { name: "Search incidents" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Go to Home" })).toHaveAttribute("href", "/");
  // The six themes, to go on from.
  await expect(page.locator("[data-slot=themes] a")).toHaveCount(6);
}

test("an unknown address is a not-found page inside the shell, with a 404", async ({ page }) => {
  const response = await page.goto("/no-such-page-here");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("There is no page at this address");
  await expectShell(page);
  const robots = await page.locator('head meta[name="robots"]').evaluateAll((m) =>
    m.map((el) => el.getAttribute("content") ?? ""),
  );
  for (const content of robots) expect(content).toMatch(/noindex/);
});

test("the not-found page follows the dark theme", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  await page.goto("/no-such-page-here");
  await expect(page.locator("html")).toHaveClass(/dark/);
  const ground = await page.locator("main").evaluate((el) => {
    let node: Element | null = el;
    while (node) {
      const bg = getComputedStyle(node).backgroundColor;
      if (bg && bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent") return bg;
      node = node.parentElement;
    }
    return "";
  });
  expect(ground).not.toBe("rgb(255, 255, 255)");
});

test("searching from the not-found page opens the search results", async ({ page }) => {
  await page.goto("/no-such-page-here");
  const box = page.getByRole("search", { name: "Search incidents" });
  await box.getByRole("searchbox").fill("1Password");
  await box.getByRole("button", { name: "Search" }).click();
  await expect(page).toHaveURL(/\/search\?q=1Password$/);
});

test("an unknown theme is the not-found page", async ({ page }) => {
  const response = await page.goto("/t/no-such-theme");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("There is no page at this address");
  await expectShell(page);
});

test("/t lists the six themes", async ({ page }) => {
  const response = await page.goto("/t");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Themes");
  await expect(page.locator("[data-slot=themes] a")).toHaveCount(6);
  await page.locator("[data-slot=themes]").getByRole("link", { name: /^Data breaches/ }).click();
  await expect(page).toHaveURL(/\/t\/breaches$/);
});

test("an unknown or expired shared link says so and offers search and Home", async ({ page }) => {
  await page.goto("/s/not-a-real-share-token-0000");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "This shared link has expired or was typed wrong",
  );
  await expectShell(page);
  await expect(page.locator("[data-slot=shared-by]")).toHaveCount(0);
});
