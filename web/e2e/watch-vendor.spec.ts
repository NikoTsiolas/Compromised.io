// Browser seam: watching a vendor on the Feed includes its products' posts (#14), as the lookup
// does ("Microsoft" finds Windows). The vendor comes from the API's alias catalog.
import { offline, expect, test } from "./test";

offline();

const WINDOWS = "[Synthetic test item] Windows zero-day exploited in attacks";
const CHROME = "[Synthetic test item] Critical Chrome flaw fixed in security update";
const WATCH_KEY = "compromised:watching:v1";

test("watching Microsoft keeps its Windows posts on the filtered Feed", async ({ page }) => {
  await page.addInitScript(
    ([key]) => window.localStorage.setItem(key, JSON.stringify(["Microsoft"])),
    [WATCH_KEY],
  );
  await page.goto("/feed?watching=1");

  const main = page.getByRole("region", { name: /posts$/ });
  await expect(main.getByRole("article").filter({ hasText: WINDOWS })).toBeVisible();
  await expect(main.getByRole("article").filter({ hasText: CHROME })).toHaveCount(0);
  await expect(
    page.getByRole("list", { name: "Watched companies" }).filter({ visible: true }).getByRole("listitem"),
  ).toHaveText([/^Microsoft1 post on this page/]);
  await expect(page.getByText("Nothing about your companies yet")).toHaveCount(0);
});
