// Browser seam: the trust label, the 0-100 score and the source names, always together (#7),
// and the "How we score" page stating the formula's numbers. Expected numbers are the anchors in
// docs/wiki/trust-labels-and-score.md, written out by hand. The seed holds the real
// BleepingComputer, Security Affairs and The Hacker News captures plus synthetic items.
import { offline, expect, test, type Page } from "./test";

offline();

// Every story on the first page is an article: the incident log's cards (#18), each named for
// its incident.
const eventRows = (page: Page) => page.getByRole("article");

const incident = (page: Page, name: string) =>
  eventRows(page).filter({
    has: page.getByRole("heading", { name, exact: true }),
  });

// Since 2026-12-01 a post leads with the evidence in words and leaves the score to the incident's
// page, where label, score and outlets stay together.
test("an event shows its label, score and the outlets counted, together, on its page", async ({
  page,
}) => {
  await page.goto("/search?view=full");
  await incident(page, "1Password customer data stolen after employee GitHub account breach")
    .getByRole("heading")
    .getByRole("link")
    .click();
  await page.waitForURL(/\/events\/\d+$/);
  const row = page.getByRole("main");

  await expect(row.getByRole("img", { name: /^Trust:/ })).toHaveAccessibleName(
    "Trust: Reported by 3 news outlets · 70/100 · Sources: BleepingComputer, Security Affairs, The Hacker News",
  );
});

test("no row shows a score without its label and sources", async ({ page }) => {
  await page.goto("/search?view=full");
  const rows = eventRows(page);
  await expect(rows.first()).toBeVisible();

  for (const row of await rows.all()) {
    const text = await row.innerText();
    if (!text.includes("/100")) continue;
    await expect(row.getByRole("img", { name: /^Trust:/ })).toHaveAccessibleName(
      /^Trust: (Confirmed by|Flaw confirmed by|Reported by \d+ news outlets?|Claimed by attackers, not confirmed|Under investigation|Disputed).* · \d{1,3}\/100 · Sources: .+$/,
    );
  }
});

test("'How we score' states the formula's numbers", async ({ page }) => {
  await page.goto("/about");
  await page.getByRole("main").getByRole("link", { name: /How we judge/ }).click();

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("How we score");
  const rules = page.getByRole("list", { name: "Formula" });
  await expect(rules.getByRole("listitem")).toHaveText([
    "Claimed by attackers, with no other coverage: 20.",
    "Reported by one news outlet: 50.",
    "Each additional independent news outlet: +10, up to 80 without official confirmation.",
    "Confirmed by an official source (the affected company, a government agency, or a security company's research team): 90.",
    "Official confirmation plus news coverage: 100.",
    "Disputed or retracted by a later source: 10.",
  ]);
  await expect(
    page.getByRole("row", { name: "Ransomware.live Attacker claim 20" }),
  ).toBeVisible();
  await expect(
    page.getByRole("row", { name: "The Record News outlet 50" }),
  ).toBeVisible();
  // Trending's formula (#10), from the API's own constants.
  await expect(page.getByText(/reported an event in the last 72 hours adds one point, halved for every 24 hours/)).toBeVisible();
  await expect(page.getByText(/views are counted once per reader per half hour/)).toBeVisible();
});
