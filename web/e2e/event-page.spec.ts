// Browser seam: each event's own page (#11). The seed holds the real BleepingComputer, Security
// Affairs and The Hacker News captures, whose 1Password stories group into one event with three
// sources, plus synthetic items (labelled as such in their headlines). Expected times are the
// captures' own pubDate values converted by hand to the reader's zone.
import { offline, expect, test, type Page } from "./test";

offline();

// A zone far from UTC, so the timeline visibly uses the reader's local time and date.
test.use({ timezoneId: "Asia/Tokyo" });

const ONEPASSWORD =
  "1Password customer data stolen after employee GitHub account breach";
const ONEPASSWORD_URL =
  "https://www.bleepingcomputer.com/news/security/1password-customer-data-stolen-after-employee-github-account-breach/";
const CHROME = "[Synthetic test item] Critical Chrome flaw fixed in security update";
const ADOBE = "[Synthetic test item] Adobe confirms data breach exposing customer records";

const story = (page: Page, title: string) =>
  page
    .getByRole("article")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) });

// The posts and the pages are called by the event itself (2026-12-01: its title, until #22
// sends a headline), so a page's h1 is the title it was opened by.
const NAMES: Record<string, string> = {
  [ONEPASSWORD]: ONEPASSWORD,
  [CHROME]: CHROME,
  [ADOBE]: ADOBE,
};

/** Opens an event's page the way a reader does: its post's headline, in the view that lists it
 * (a flaw is in Vulnerabilities, not Incidents). */
async function openEvent(page: Page, title: string) {
  await page.goto("/everything");
  await page
    .getByRole("list", { name: "Everything" })
    .getByRole("heading", { name: title, exact: true })
    .getByRole("link")
    .click();
  await expect(page).toHaveURL(/\/events\/\d+$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
}

test("a post's headline opens the event page; each outlet's name opens its report", async ({
  page,
}) => {
  await page.goto("/search?view=full");
  const row = story(page, ONEPASSWORD);
  await expect(row.getByRole("group", { name: "Evidence" }).getByRole("link", { name: "BleepingComputer" })).toHaveAttribute(
    "href",
    ONEPASSWORD_URL,
  );

  await openEvent(page, ONEPASSWORD);

  // On the page, the evidence links to each report too, and the timeline lists their headlines.
  const outlet = page.getByRole("main").getByRole("group", { name: "Evidence" }).getByRole("link", { name: "BleepingComputer" });
  await expect(outlet).toHaveAttribute("href", ONEPASSWORD_URL);
  await expect(outlet).toHaveAttribute("target", "_blank");
});

test("an event's address is stable: opening it directly shows the same event", async ({
  page,
}) => {
  await openEvent(page, ONEPASSWORD);
  const address = page.url();

  await page.goto(address);

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(NAMES[ONEPASSWORD]);
});

test("the page shows the organization, trust label with score and sources", async ({ page }) => {
  await openEvent(page, ONEPASSWORD);
  const event = page.getByRole("main");

  await expect(event).toContainText("1Password");
  const trust = event.getByRole("img", { name: /^Trust:/ });
  await expect(trust).toHaveAccessibleName(/Reported by 3 news outlets/);
  // The gauge shows the score; beside it, the outlets it counted (said once, the round 2 audit).
  await expect(trust).toHaveText("BleepingComputer, Security Affairs, The Hacker News");
  await expect(event.getByRole("meter", { name: /^Evidence confidence/ })).toHaveAttribute("aria-valuenow", "70");
  await expect(event.getByRole("link", { name: "How we score" }).first()).toHaveAttribute("href", "/how-we-score");
  await expect(trust).toHaveAccessibleName(/Sources: BleepingComputer, Security Affairs, The Hacker News$/);
});

test("the evidence cell copies as it reads: the outlets once, no hidden sentence beside it", async ({ page }) => {
  await openEvent(page, ONEPASSWORD);
  const cell = page.getByRole("main").locator("[data-tile=trust]");
  // What a reader gets by selecting the cell and copying it (Niko's paste of the SAP page read
  // "Sources: SecurityWeek, … The Record80/100").
  const copied = await cell.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const selection = getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
    return selection.toString();
  });
  expect(copied.match(/BleepingComputer/g)).toHaveLength(1);
  expect(copied).not.toContain("Sources:");
  expect(copied).not.toContain("Reported by");
});

test("the timeline lists every source in publication order at its original time, in local time", async ({
  page,
}) => {
  await openEvent(page, ONEPASSWORD);
  const timeline = page.getByRole("list", { name: "Timeline" });

  // pubDates: Wed 25 Nov 21:33:33 UTC, Thu 26 Nov 09:42:47 UTC, Thu 26 Nov 16:27:25 +0530. One
  // human format, the zone in the time's title rather than in the line.
  await expect(timeline.getByRole("listitem")).toHaveText([
    /^26 Nov 2026, 06:33\s*·\s*BleepingComputer\s*1Password customer data stolen after employee GitHub account breach$/,
    /^26 Nov 2026, 18:42\s*·\s*Security Affairs\s*1Password Hacked: Customer Names and Emails Copied, Vaults Untouched$/,
    /^26 Nov 2026, 19:57\s*·\s*The Hacker News\s*1Password Hacked, Customer Data and Source Code Stolen in GitHub Account Breach$/,
  ]);
  await expect(timeline.locator("time").first()).toHaveAttribute(
    "datetime",
    "2026-11-25T21:33:33Z",
  );
  await expect(timeline.locator("time").first()).toHaveAttribute("title", "26 Nov 2026, 06:33 GMT+9");
  const links = timeline.getByRole("link");
  await expect(links).toHaveCount(3);
  await expect(links.nth(0)).toHaveAttribute("href", ONEPASSWORD_URL);
  await expect(links.nth(1)).toHaveAttribute("href", /^https:\/\/securityaffairs\.com\//);
  await expect(links.nth(2)).toHaveAttribute("href", /^https:\/\/thehackernews\.com\//);
});

test("the page shows the AI summary with its label, the advice from the source and technical details", async ({
  page,
}) => {
  await openEvent(page, CHROME);
  const event = page.getByRole("main");

  await expect(event).toContainText(
    "AI summarySynthetic summary: a serious flaw in Chrome has been fixed in an update.",
  );
  await expect(event.locator("#event-do-part")).toContainText("Synthetic action: install the latest Chrome update.");
  // No source named a CVE for it, so there are no technical details to give (#23).
  await expect(page.locator("[data-section=event-technical]")).toHaveCount(0);
});

test("a rules-only event has no AI label, and no technical details when there are none to give", async ({
  page,
}) => {
  await openEvent(page, ONEPASSWORD);

  await expect(page.getByRole("main")).not.toContainText("AI summary");
  // (#23) An empty "CVE identifiers: None named" row was noise: the part shows only with facts.
  await expect(page.locator("[data-section=event-technical]")).toHaveCount(0);
});

test("the publisher's picture is shown with its credit; without one, the logo tile", async ({
  page,
}) => {
  await openEvent(page, ADOBE);
  await expect(page.getByRole("img", { name: "Picture from SecurityWeek" })).toBeVisible();
  await expect(page.getByRole("main")).toContainText("Image: SecurityWeek");

  // The Hacker News's picture is not served in the suite, so the 1Password mark takes its place.
  await openEvent(page, ONEPASSWORD);
  await expect(page.getByRole("img", { name: /^Picture from/ })).toHaveCount(0);
  await expect(page.getByRole("main")).not.toContainText("Image:");
});

test("the page has a title and description for sharing, from stored text, with no publisher photo", async ({
  page: visitor,
  browser,
}) => {
  await openEvent(visitor, ADOBE);
  // As a link preview reads it: the address loaded on its own by a preview bot, which gets the
  // metadata in the head (a visit from the first page can keep that page's share image).
  const context = await browser.newContext({ userAgent: "Twitterbot/1.0" });
  const page = await context.newPage();
  await page.goto(visitor.url());

  await expect(page).toHaveTitle(`${NAMES[ADOBE]} · Compromised`);
  const meta = (selector: string) => page.locator(`head meta[${selector}]`);
  await expect(meta('name="description"')).toHaveAttribute("content", /\S/);
  await expect(meta('property="og:title"')).toHaveAttribute("content", NAMES[ADOBE]);
  await expect(meta('property="og:description"')).toHaveAttribute("content", /\S/);
  await expect(meta('property="og:type"')).toHaveAttribute("content", "article");
  await expect(meta('property="og:image"')).toHaveCount(0);
  await expect(meta('name="twitter:image"')).toHaveCount(0);
  await context.close();
});

test("the share description carries the summary, how sure we are and what to do", async ({ page: visitor, browser }) => {
  await openEvent(visitor, CHROME);
  // Read as a link preview does: the address loaded on its own by a preview bot, which gets the
  // metadata in the head (a visit from the first page can leave that page's description there
  // beside this one, and ordinary browsers get it streamed).
  const context = await browser.newContext({ userAgent: "Twitterbot/1.0" });
  const page = await context.newPage();
  await page.goto(visitor.url());

  // (#23) The link preview answers what happened, how sure, and what to do, in plain words.
  for (const meta of ['head meta[name="description"]', 'head meta[property="og:description"]']) {
    await expect(page.locator(meta)).toHaveAttribute(
      "content",
      /^Synthetic summary: a serious flaw in Chrome has been fixed in an update\. (Confirmed|Flaw confirmed|Reported)[^.]*\. What to do: Synthetic action: install the latest Chrome update\.$/,
    );
  }
  await context.close();
});

for (const address of ["/events/999999999", "/events/not-an-event"]) {
  test(`an unknown event (${address}) is a proper not-found page`, async ({ page }) => {
    const response = await page.goto(address);

    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("This incident isn’t here");
    // Every robots line on the page says noindex (the page's and the not-found page's own).
    const robots = await page.locator('head meta[name="robots"]').evaluateAll((m) =>
      m.map((el) => el.getAttribute("content") ?? ""),
    );
    expect(robots.length).toBeGreaterThan(0);
    for (const content of robots) expect(content).toMatch(/noindex/);
    await page.getByRole("link", { name: "Go to Home" }).click();
    await expect(page).toHaveURL(/\/$/);
  });
}

// A picture can carry the view-transition name `event-media-<id>` (MediaMorph), which must be
// unique on a page, and a reader should not meet the same incident twice on one page: not on the
// first page, in Everything or in search results. Each story is an article labelled by its
// headline, whose id holds the event id.
for (const [name, path] of [
  ["The first page", "/"],
  ["Everything", "/everything"],
  ["search", "/search"],
] as const) {
  test(`${name} shows each event (and so each event's picture) once`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("article").first()).toBeVisible();
    const ids = await page
      .locator("article[aria-labelledby]")
      .evaluateAll((els) =>
        els
          .map((el) => el.getAttribute("aria-labelledby")?.match(/^[a-z-]+-(\d+)-(?:headline|name)$/)?.[1])
          .filter((id): id is string => Boolean(id)),
      );
    expect(ids.length).toBeGreaterThan(path === "/" ? 0 : 3);
    expect(new Set(ids).size).toBe(ids.length);
  });
}

test("the event page is the post's family: the headline, its evidence, then the record", async ({
  page,
}) => {
  await openEvent(page, ONEPASSWORD);
  const main = page.getByRole("main");
  const evidence = main.getByRole("group", { name: "Evidence" });
  for (const outlet of ["BleepingComputer", "Security Affairs", "The Hacker News"]) {
    await expect(evidence.getByRole("link", { name: outlet })).toBeVisible();
  }
  await expect(main.getByRole("link", { name: "How we score" })).toBeVisible();
  // No source named a CVE, so no technical details.
  await expect(main.locator("[data-section=event-technical]")).toHaveCount(0);
});

// #29 (D1): what to do leads, then what happened, what was involved, how sure and the timeline
// (incident-page.spec.ts covers the layout).
test("the page answers what to do, what happened, who is affected and how sure", async ({ page }) => {
  await openEvent(page, ONEPASSWORD);
  await expect(page.locator("#event-do-part").getByRole("list", { name: "Steps" })).toBeVisible();
  await expect(page.locator("#event-what-part")).toBeVisible();
  await expect(page.locator("#event-sure-part")).toContainText("Reported by 3 news outlets");
  await expect(page.getByRole("main")).toContainText("Everything about 1Password");
});

test("the actions: Watch as the one primary action, Share, a plain summary, and a report of a problem under the timeline", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openEvent(page, ONEPASSWORD);
  const actions = page.locator("[data-slot=actions]");
  await expect(actions.getByRole("list", { name: "Actions" }).getByRole("listitem")).toHaveText([
    "Share",
    "Copy a plain summary",
  ]);
  await actions.getByRole("button", { name: "Watch 1Password" }).click();
  await expect(actions.getByRole("button", { name: "Watch 1Password" })).toHaveAttribute("aria-pressed", "true");

  await actions.getByRole("button", { name: "Copy a plain summary" }).click();
  await expect(actions.getByRole("status")).toHaveText("Summary copied");
  const summary = await page.evaluate(() => navigator.clipboard.readText());
  expect(summary.split("\n")[0]).toBe(ONEPASSWORD);
  expect(summary).toContain("Who was hit: 1Password");
  expect(summary).toContain("How sure: Reported by 3 news outlets.");
  // The verdict and the general steps travel with it, each labelled for what it is (#29).
  expect(summary).toMatch(/^Verdict: (Act now|Worth checking|No action needed|Not enough known yet)\. \S/m);
  expect(summary).toContain("General steps (not from a source, check them):");
  expect(summary).toMatch(/\/events\/\d+$/);

  await page.locator("[data-slot=report]").getByRole("button", { name: "Report a problem" }).click();
  const form = page.locator("[data-slot=popover-content]");
  await form.getByRole("button", { name: "Send the report" }).click();
  await expect(form.getByRole("alert")).toHaveText("Choose what is wrong.");
  await form.getByRole("radio", { name: "A detail is wrong" }).check();
  await form.getByLabel("Anything to add (optional)").fill("The date is a day off.");
  await form.getByRole("button", { name: "Send the report" }).click();
  await expect(form.getByRole("status")).toContainText("The report is with the team");
});
