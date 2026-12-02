// Browser seam: with no Brandfetch client ID set (#20), the site draws logos exactly as before:
// Simple Icons marks and lettermarks, and it never asks the logo service for anything. Every
// other spec in the "chromium" project runs this way too.
import { offline, expect, test } from "./test";

offline();

test("with no client ID the site never contacts the logo service and keeps its own marks", async ({
  page,
}) => {
  const asked: string[] = [];
  page.on("request", (r) => {
    if (new URL(r.url()).hostname === "cdn.brandfetch.io") asked.push(r.url());
  });
  await page.goto("/everything");
  const onepassword = page
    .locator("[data-slot=card]")
    .filter({
      has: page.getByRole("heading", {
        name: "1Password customer data stolen after employee GitHub account breach",
        exact: true,
      }),
    })
    .first();
  await expect(onepassword.locator("[data-slot=tile] svg[data-logo=simple-icons]")).toBeAttached();
  await expect(page.locator("img[data-logo]")).toHaveCount(0);
  await page.goto("/preview");
  await expect(page.locator("img[data-logo]")).toHaveCount(0);
  await expect(page.locator("img[referrerpolicy=origin]")).toHaveCount(0);
  expect(asked).toEqual([]);
});
