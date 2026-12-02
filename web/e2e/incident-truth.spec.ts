// Browser seam: incident truth (#22) as the pages show it. A post names an organisation as hit
// only when a source's own words or fields say so (the roles' victims), with that evidence on the
// incident's page; the reporter of a piece of research is never shown as its victim. The test
// case is the real Okta story (tests/fixtures/real/thehackernews-okta.xml): Okta's threat
// intelligence team links a group to a leak site; Okta was not breached.
import { expect, offline, test } from "./test";

offline();

const OKTA = "Okta Links ShinyHunters-Associated Vishing Group to New INCEPTION Data Leak Site";
const ONEPASSWORD = "1Password customer data stolen after employee GitHub account breach";

test("the Okta story is research with no one named as hit, never an Okta breach", async ({ page }) => {
  await page.goto("/t/research");
  const post = page.locator("[data-slot=card]").filter({ has: page.getByRole("heading", { name: OKTA }) });
  await expect(post).toBeVisible();
  await expect(post.locator("[data-slot=kind]")).toHaveText("Research");
  await expect(post).not.toContainText(/okta (data )?breach/i);

  await post.getByRole("link", { name: OKTA }).click();
  await expect(page.getByRole("heading", { level: 1, name: OKTA })).toBeVisible();
  const who = page.locator("#event-affected-part");
  await expect(who).toContainText("No source says an organisation was hit.");
  await expect(page.getByRole("list", { name: "Organisations hit" })).toHaveCount(0);
  await expect(page.getByRole("article", { name: OKTA })).not.toContainText(/okta (data )?breach|okta was (breached|hacked)/i);
});

test("a victim is named with the source's own words beside it", async ({ page }) => {
  await page.goto("/everything");
  await page.getByRole("link", { name: ONEPASSWORD }).first().click();
  const hit = page.getByRole("list", { name: "Organisations hit" });
  await expect(hit.getByRole("listitem")).toHaveCount(1);
  await expect(hit).toContainText("1Password");
  await expect(hit.locator("[data-slot=evidence]")).toContainText("BleepingComputer");
});
