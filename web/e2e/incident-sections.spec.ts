// Browser seam: the incident page as a header and tabs (#23, the owner, 2026-12-02: "have it as tab
// or something … be more professional"): the kind and evidence, the headline, one plain sentence on
// who was hit, one primary action, the key facts in a row, then the tabs Overview, Timeline (n) and,
// only with a CVE, Technical. The overview holds What happened, What to do, Are you affected? and
// the details. Seeded as feed.spec.ts: the real 1Password story (a victim, no
// advice, no photo served in the suite), the synthetic Chrome flaw (a source's advice), the real
// Okta story (research, no one hit). Signed in through the development mail sink, as
// account.spec.ts does; no email is ever sent.
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

import { mailSinkDir } from "./env";
import { expect, offline, test, type Page } from "./test";

offline();

const ONEPASSWORD = "1Password customer data stolen after employee GitHub account breach";
const CHROME = "[Synthetic test item] Critical Chrome flaw fixed in security update";
const OKTA = "Okta Links ShinyHunters-Associated Vishing Group to New INCEPTION Data Leak Site";

async function open(page: Page, title: string) {
  await page.goto("/everything");
  await page.getByRole("heading", { name: title, exact: true }).first().getByRole("link").click();
  await expect(page).toHaveURL(/\/events\/\d+$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
}

const section = (page: Page, id: string) => page.locator(`[data-section=${id}]`);

async function signInWith(page: Page, services: string[]) {
  const address = `sections-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
  await page.goto("/sign-in");
  await page.getByLabel("Email address").fill(address);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page.getByRole("status")).toContainText("Check your email");
  let link: string | undefined;
  for (let attempt = 0; attempt < 50 && !link; attempt++) {
    for (const name of (await readdir(mailSinkDir).catch(() => [] as string[])).sort().reverse()) {
      const message = JSON.parse(await readFile(join(mailSinkDir, name), "utf8"));
      if (message.to === address) link = /http:\/\/\S+\/sign-in\/link#token=[A-Za-z0-9_-]+/.exec(message.text)?.[0];
      if (link) break;
    }
    if (!link) await new Promise((resolve) => setTimeout(resolve, 100));
  }
  await page.goto(link!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByTestId("account-email")).toHaveText(address);
  for (const name of services) {
    await page.getByLabel("Add a service").fill(name);
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByRole("list", { name: "Your services", exact: true })).toContainText(name);
  }
}

test("an incident reads top to bottom: kind and evidence, headline, who was hit, one action, the key facts, then the tabs", async ({
  page,
}) => {
  await open(page, ONEPASSWORD);
  const main = page.getByRole("main");
  await expect(main.locator("[data-slot=kind]")).toHaveText(/^Breach\s*·\s*Reported by 3 news outlets$/);
  await expect(main.locator("[data-slot=status]")).toHaveText("1Password was hit by a data breach.");
  // One primary action, and it is the organisation's.
  await expect(main.locator("[data-slot=primary]")).toHaveCount(1);
  await expect(main.locator("[data-slot=primary]")).toHaveAccessibleName("Watch 1Password");
  // The key facts in one row, dates in one human format with no zone in the line.
  const facts = main.locator("[data-slot=facts]");
  await expect(facts.locator("[data-tile] > dt")).toHaveText(["First reported", "Latest report", "Sources", "Evidence confidence"]);
  await expect(facts.locator("[data-tile=first] dd")).toHaveText(/^\d{1,2} [A-Z][a-z]{2} \d{4}$/);
  // 1Password itself has not said so in any source: no tick, and the details say so plainly.
  await expect(main.getByLabel("Confirmed by the organisation")).toHaveCount(0);
  await expect(main.locator("[data-fact=confirmed] dd")).toHaveText("No statement from 1Password among the sources yet");

  await expect(main.getByRole("tab")).toHaveText(["Overview", "Timeline 3"]);
  await expect(main.getByRole("tab", { name: "Overview" })).toHaveAttribute("aria-selected", "true");
  const titles = await main.getByRole("tabpanel").locator("h2").allTextContents();
  expect(titles).toEqual(["What happened", "What to do", "Are you affected?", "Details"]);
});

test("the tabs are keyboard operable and the address keeps the tab, so a shared link opens on it", async ({ page }) => {
  await open(page, ONEPASSWORD);
  const overview = page.getByRole("tab", { name: "Overview" });
  const timeline = page.getByRole("tab", { name: "Timeline 3" });
  // Roving focus: only the selected tab is in the tab order.
  await expect(overview).toHaveAttribute("tabindex", "0");
  await expect(timeline).toHaveAttribute("tabindex", "-1");

  await overview.focus();
  await page.keyboard.press("ArrowRight");
  await expect(timeline).toBeFocused();
  await expect(timeline).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel", { name: /^Timeline/ }).getByRole("list", { name: "Timeline" })).toBeVisible();
  await expect(page.getByRole("tabpanel", { name: "Overview" })).toBeHidden();
  await expect(page).toHaveURL(/\?tab=timeline$/);
  // Past the last tab, round to the first; Home and End go to the ends.
  await page.keyboard.press("ArrowRight");
  await expect(overview).toBeFocused();
  await expect(page).not.toHaveURL(/tab=/);
  await page.keyboard.press("End");
  await expect(timeline).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Home");
  await expect(overview).toHaveAttribute("aria-selected", "true");

  // The address opens on its tab, rendered so by the server (every panel is in the page).
  const address = page.url().replace(/\?.*$/, "");
  await page.goto(`${address}?tab=timeline`);
  await expect(page.getByRole("tab", { name: "Timeline 3" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("list", { name: "Timeline" })).toBeVisible();
  // An unknown or absent tab opens the overview.
  await page.goto(`${address}?tab=technical`);
  await expect(page.getByRole("tab", { name: "Overview" })).toHaveAttribute("aria-selected", "true");
});

test("every panel is in the server's HTML, and each tab is a link to its own address", async ({ page, request }) => {
  await open(page, ONEPASSWORD);
  // As a crawler reads it: the HTML itself, before any script runs.
  const html = await (await request.get(`${page.url()}?tab=timeline`)).text();
  for (const panel of ["overview", "timeline"]) expect(html).toContain(`data-panel="${panel}"`);
  expect(html).not.toContain(`data-panel="technical"`);
  expect(html).toContain('href="?tab=timeline"');
  // The server renders the asked-for tab selected, so the address opens on it.
  expect(html).toMatch(/id="tab-timeline"[^>]*aria-selected="true"|aria-selected="true"[^>]*id="tab-timeline"/);
  expect(html).toContain("1Password customer data stolen after employee GitHub account breach");
});

test("with no advice from a source, What to do is one quiet line in the overview, never a tab of its own", async ({ page }) => {
  await open(page, ONEPASSWORD);
  await expect(section(page, "event-do")).toContainText("No source has said what to do yet.");
  await expect(section(page, "event-do").getByRole("list", { name: "Steps" })).toHaveCount(0);
  await expect(page.getByRole("tab", { name: /what to do/i })).toHaveCount(0);
});

test("with a source's advice, What to do quotes it as theirs", async ({ page }) => {
  await open(page, CHROME);
  const action = section(page, "event-do");
  await expect(action).toContainText("Synthetic action: install the latest Chrome update.");
  await expect(action).toContainText("In a source’s own words.");
});

test("a victim is named with the source's words; with none, the page names no one and its action is the first report", async ({
  page,
}) => {
  await open(page, ONEPASSWORD);
  const affected = section(page, "event-affected");
  await expect(affected.getByRole("list", { name: "Organisations hit" })).toContainText("1Password");
  await expect(affected.locator("[data-slot=evidence]")).toContainText("BleepingComputer");

  await page.goto("/t/research");
  await page.getByRole("heading", { name: OKTA }).first().getByRole("link").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(OKTA);
  await expect(page.locator("[data-slot=status]")).toHaveText(/^No organisation is named as hit\./);
  // No one hit and nothing named to look up: no "Are you affected?" at all, rather than a part
  // that only repeats the status line.
  await expect(section(page, "event-affected")).toHaveCount(0);
  await expect(page.getByRole("list", { name: "Organisations hit" })).toHaveCount(0);
  await expect(page.locator("[data-slot=primary]")).toHaveAccessibleName("Read the first report");
});

test("the key facts and the details show only what the data holds", async ({ page }) => {
  await open(page, ONEPASSWORD);
  const facts = page.locator("[data-slot=facts]");
  await expect(facts.locator("[data-tile=trust]")).toContainText("70/100");
  await expect(facts.locator("[data-tile=sources]")).toContainText("3 outlets");
  await expect(facts.locator("[data-tile=sources]")).toContainText("3 reports");
  // No source named a CVE: no CVE row and no Technical tab, never an empty one.
  await expect(section(page, "event-details").locator("[data-fact=cve]")).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "Technical" })).toHaveCount(0);
});

test("signed out, Are you affected? checks this browser's watch list, never the reader's exposure", async ({ page }) => {
  await open(page, ONEPASSWORD);
  const yours = section(page, "event-affected").locator("[data-slot=yours]");
  await expect(yours).toHaveAttribute("data-yours", "no");
  await expect(yours).toContainText("1Password is not on this browser’s watch list.");
  await page.locator("[data-slot=primary]").click();
  await expect(yours).toHaveAttribute("data-yours", "yes");
  await expect(yours).toContainText("This browser watches 1Password.");
  await expect(page.getByRole("main")).not.toContainText(/you (are|were|may be) (affected|compromised|exposed)/i);
});

test("signed in with the organisation among their services, the page says so", async ({ page }) => {
  await signInWith(page, ["1Password"]);
  await open(page, ONEPASSWORD);
  const yours = section(page, "event-affected").locator("[data-slot=yours]");
  await expect(yours).toHaveAttribute("data-yours", "yes");
  await expect(yours).toContainText("1Password is in your services.");
});

test("signed in without it, the page says it is not among their services and how to add it", async ({ page }) => {
  await signInWith(page, ["Adobe"]);
  await open(page, ONEPASSWORD);
  const yours = section(page, "event-affected").locator("[data-slot=yours]");
  await expect(yours).toHaveAttribute("data-yours", "no");
  await expect(yours).toContainText("1Password is not in your services.");
  await expect(yours.getByRole("link", { name: "Add it in My services" })).toHaveAttribute("href", "/my-services");
});

test("with no photo, the organisation's logo stands whole on its tile; with no organisation either, a motif for the kind of event", async ({
  page,
}) => {
  // The Hacker News's picture is not served in the suite: 1Password's mark takes its place.
  await open(page, ONEPASSWORD);
  const anchor = page.locator("[data-slot=anchor] [data-slot=tile]");
  await expect(anchor).toHaveAttribute("data-tile", "logo");
  await expect(anchor.getByRole("img", { name: "1Password logo" })).toBeVisible();

  // Research with no photo and no one hit: the kind of event in words over its motif, the same
  // on every visit.
  await page.goto("/t/research");
  const card = page
    .locator("[data-slot=card]")
    .filter({ has: page.getByRole("heading", { name: OKTA }) })
    .first();
  // Okta reported it and was not hit, so the tile never wears Okta's logo or name.
  const tile = card.locator("[data-slot=tile]");
  await expect(tile).toHaveAttribute("data-tile", "motif");
  await expect(tile).toHaveText("Research");
  await expect(tile.locator("svg[data-motif=reading]")).toBeAttached();
  const drawn = await tile.locator("svg[data-motif]").innerHTML();
  await page.reload();
  expect(await card.locator("[data-slot=tile] svg[data-motif]").innerHTML()).toBe(drawn);
  // Never an empty box: every tile on the first page carries a logo, a name or a motif.
  await page.goto("/");
  for (const t of await page.locator("[data-slot=tile]").all()) {
    expect(((await t.textContent()) ?? "").trim().length + (await t.locator("img, svg").count())).toBeGreaterThan(0);
  }
});
