// Browser seam: watching a vendor includes its products' incidents (#14), as the lookup does
// ("Microsoft" finds Windows). The vendor comes from the API's alias catalog. On the first page's
// Watching view since the Feed went (#19).
import { offline, expect, test } from "./test";

offline();

const WINDOWS = "[Synthetic test item] Windows zero-day exploited in attacks";
const CHROME = "[Synthetic test item] Critical Chrome flaw fixed in security update";
const WATCH_KEY = "compromised:watching:v1";

test("watching Microsoft keeps its Windows incidents in the Watching view", async ({ page }) => {
  await page.addInitScript(
    ([key]) => window.localStorage.setItem(key, JSON.stringify(["Microsoft"])),
    [WATCH_KEY],
  );
  await page.goto("/?watching=1");

  const main = page.getByRole("list", { name: /incidents/i });
  await expect(main.getByRole("article").filter({ hasText: WINDOWS })).toBeVisible();
  await expect(main.getByRole("article").filter({ hasText: CHROME })).toHaveCount(0);
  await expect(page.getByText("Nothing about the organisations you watch")).toHaveCount(0);
});
