// Browser seam: the first page (the incident log since #18) against the API and a database
// seeded with the real BleepingComputer, Security Affairs and The Hacker News captures plus
// synthetic items (see api/tests/fixtures/*/README.md). All three outlets covered the 1Password
// breach. The globe, calendar and the log's own rules are in incident-log.spec.ts.
// Times are checked in New York so that "local time" is visibly not UTC.
import { offline, expect, test, type Page } from "./test";

offline();


test.use({ timezoneId: "America/New_York" });

const ONEPASSWORD =
  "1Password customer data stolen after employee GitHub account breach";
const SYNTHETIC_MARKUP =
  "[Synthetic test item] Builds < 2.4 & AT&T breach renders as text";

const LOG_NAMES = [
  "Flight Centre data breach",
  "1Password data breach",
  "Windows zero-day flaw",
  "Chrome security flaw",
  "AT&T data breach",
  "Adobe data breach",
  "Slack data breach",
];

// The first page is the incident log (#18): each incident is a card named for the incident;
// publishers' headlines sit in its details, behind "Details" in the card's action row.
const cards = (page: Page) => page.getByRole("list", { name: "Incidents" }).getByRole("article");
const card = (page: Page, name: string) =>
  cards(page).filter({ has: page.getByRole("heading", { name, exact: true }) });
const reports = (page: Page, name: string) =>
  card(page, name).getByRole("button", { name: /^(Details|Hide details)$/ });

test("the log lists in-scope incidents newest first, each named for the incident", async ({
  page,
}) => {
  await page.goto("/");

  await expect(cards(page).getByRole("heading")).toHaveText(LOG_NAMES);
  // The name opens the incident's page; the publisher's headline is one of its reports.
  await expect(
    card(page, "1Password data breach").getByRole("link", { name: "1Password data breach" }),
  ).toHaveAttribute("href", /^\/events\/\d+$/);
  await reports(page, "1Password data breach").click();
  const headline = page.getByRole("link", { name: ONEPASSWORD, exact: true });
  await expect(headline).toHaveAttribute(
    "href",
    "https://www.bleepingcomputer.com/news/security/1password-customer-data-stolen-after-employee-github-account-breach/",
  );
  await expect(headline).toHaveAttribute("target", "_blank");
  await expect(headline).toHaveAttribute("rel", "noopener noreferrer");
});

test("an incident covered by several outlets names them all, and lists every report", async ({
  page,
}) => {
  await page.goto("/");
  const story = card(page, "1Password data breach");
  // Named once, in the trust line (#16).
  await expect(story.getByLabel("Trust")).toContainText(
    "Sources: BleepingComputer, Security Affairs, The Hacker News",
  );

  await reports(page, "1Password data breach").click();
  const security = story.getByRole("link", {
    name: "1Password Hacked: Customer Names and Emails Copied, Vaults Untouched",
  });
  await expect(security).toHaveAttribute(
    "href",
    "https://securityaffairs.com/204031/cyber-crime/1password-hacked-customer-names-and-emails-copied-vaults-untouched.html",
  );
  await expect(security).toHaveAttribute("rel", "noopener noreferrer");
  await expect(
    story.getByRole("link", {
      name: "1Password Hacked, Customer Data and Source Code Stolen in GitHub Account Breach",
    }),
  ).toBeVisible();

  // A single-source incident has one report.
  await expect(card(page, "Flight Centre data breach")).toContainText("1 outlet");
});

test("times are shown in the reader's own time zone without hydration errors", async ({
  page,
}) => {
  const problems: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(m.text());
  });
  page.on("pageerror", (e) => problems.push(e.message));
  await page.goto("/");

  await reports(page, "1Password data breach").click();
  const time = card(page, "1Password data breach").locator("dd time").first();
  await expect(time).toHaveAttribute("datetime", "2026-11-25T21:33:33Z");
  // 21:33 UTC is 16:33 in New York.
  await expect(time).toHaveText("25 Nov 2026, 16:33 EST");
  expect(problems.filter((p) => /hydrat/i.test(p))).toEqual([]);
});

test("a publisher's own image is loaded from the publisher, credited, with no referrer", async ({
  page,
}) => {
  await page.goto("/");

  const adobe = card(page, "Adobe data breach");
  const image = adobe.getByRole("img");
  // Pictures below the fold load lazily, when the reader gets near them.
  await adobe.scrollIntoViewIfNeeded();
  await expect(image).toHaveAttribute(
    "src",
    "https://images.example.com/synthetic/loads.png",
  );
  await expect(image).toHaveAttribute("referrerpolicy", "no-referrer");
  await expect
    .poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth))
    .toBeGreaterThan(0);
  // The credit sits on the picture from 640px, beneath it on phones: one of the two shows.
  await expect(adobe.getByText("Image: SecurityWeek").filter({ visible: true })).toHaveCount(1);
});

test("an incident whose image is broken or missing gets a designed tile instead", async ({
  page,
}) => {
  await page.goto("/");

  // Broken image URL: the lettermark tile replaces it and the credit goes with it.
  const slack = card(page, "Slack data breach");
  // Pictures below the fold load lazily, when the reader gets near them.
  await slack.scrollIntoViewIfNeeded();
  const tile = slack.locator("[data-media]");
  await expect(tile).toHaveAttribute("data-media", "lettermark");
  await expect(tile).toHaveText("S");
  await expect(slack.locator("img")).toHaveCount(0);
  await expect(slack.getByText(/^Image:/)).toHaveCount(0);

  // No image that loads, and a logo the catalog can resolve: the company's logo.
  const onepassword = card(page, "1Password data breach");
  await expect(onepassword.locator("[data-media]")).toHaveAttribute("data-media", "logo");
  await expect(onepassword.getByRole("img", { name: "1Password logo" })).toBeVisible();

  // No image and no logo: a lettermark.
  const windows = card(page, "Windows zero-day flaw");
  await expect(windows.locator("[data-media]")).toHaveAttribute("data-media", "lettermark");
  await expect(windows.locator("[data-media]")).toHaveText("W");
});

test("type is Helvetica Neue first, with monospace for times", async ({ page }) => {
  await page.goto("/");
  const first = card(page, "1Password data breach");

  const nameFont = await first
    .getByRole("heading")
    .evaluate((el) => getComputedStyle(el).fontFamily);
  expect(nameFont).toMatch(/^"Helvetica Neue"/);

  const timeFont = await first
    .locator("time")
    .first()
    .evaluate((el) => getComputedStyle(el).fontFamily);
  expect(timeFont).toMatch(/monospace/);
});

test("a card says how it happened and how sure anyone is, never an invented value", async ({
  page,
}) => {
  await page.goto("/");
  const first = card(page, "1Password data breach");

  await expect(first).not.toContainText("Not yet assessed");
  await expect(first.getByLabel("Trust")).toContainText("Reported by 3 news outlets");
  // The employee's GitHub account "was hacked", so the attack vector is a compromised account.
  await expect(first).toContainText("HowCompromised account");
  // No source named a threat actor, so the card names none.
  await expect(first).not.toContainText("Named by a source");
  await expect(page.getByText("Sample data")).toHaveCount(0);
});

test("the section tabs live in the Feed; the log points there for every incident", async ({
  page,
}) => {
  // Category filtering is tested on the Feed (feed-tab.spec.ts), where the tabs moved in #16.
  await page.goto("/");
  await expect(page.getByRole("tab")).toHaveCount(0);
  await page.getByRole("link", { name: "Every incident, by category, in the Feed" }).click();
  await expect(page).toHaveURL(/\/feed$/);
  await expect(page.getByRole("navigation", { name: "Categories" })).toBeVisible();
});

test("text from the API is rendered as text, never as markup", async ({ page }) => {
  await page.goto("/");

  await reports(page, "AT&T data breach").click();
  // The publisher's headline, as text, is in the details.
  await expect(page.getByRole("link", { name: SYNTHETIC_MARKUP, exact: true })).toBeVisible();
  expect(
    await page.evaluate(() => (window as { __injected?: number }).__injected),
  ).toBeUndefined();
});

test("a card's reports expand inline under it and collapse again", async ({ page }) => {
  await page.goto("/");
  const first = card(page, "1Password data breach");
  const toggle = reports(page, "1Password data breach");

  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(first.getByRole("link", { name: ONEPASSWORD })).toBeHidden();

  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(first.getByRole("link", { name: ONEPASSWORD })).toBeVisible();

  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(first.getByRole("link", { name: ONEPASSWORD })).toBeHidden();
});

test("the theme switch moves between light and dark and is remembered", async ({
  page,
}) => {
  await page.goto("/");
  const html = page.locator("html");
  const toggle = page.getByRole("switch", { name: "Dark theme" });
  const background = () =>
    page.evaluate(() => getComputedStyle(document.body).backgroundColor);

  await expect(toggle).toHaveAttribute("aria-checked", "false");
  expect(await background()).toBe("rgb(255, 255, 255)");

  await toggle.click();
  await expect(html).toHaveClass(/\bdark\b/);
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  // The brand's near-black (#18).
  expect(await background()).toBe("rgb(9, 9, 11)");

  await page.reload();
  await expect(html).toHaveClass(/\bdark\b/);
  await expect(toggle).toHaveAttribute("aria-checked", "true");

  await toggle.click();
  await expect(html).not.toHaveClass(/\bdark\b/);
});

test.describe("when the operating system prefers dark", () => {
  test.use({ colorScheme: "dark" });

  test("a first-time visitor still gets the white page", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
    expect(
      await page.evaluate(() => getComputedStyle(document.body).backgroundColor),
    ).toBe("rgb(255, 255, 255)");
    await expect(page.getByRole("switch", { name: "Dark theme" })).toHaveAttribute(
      "aria-checked",
      "false",
    );
  });
});

test.describe("at phone width", () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });

  test("the instruments, then the incidents, all within the screen", async ({ page }) => {
    await page.goto("/");

    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);

    const top = async (name: string) =>
      (await page.getByRole("region", { name }).boundingBox())!.y;
    // The calendar first, then the first incidents, then the globe and the chart (#18).
    expect(await top("Incidents each day")).toBeLessThan(await top("Latest incidents"));
    expect(await top("Latest incidents")).toBeLessThan(await top("Where the organisations hit are based"));
    expect(await top("Where the organisations hit are based")).toBeLessThan(await top("Flaws attackers are using"));

    await expect(page.getByRole("banner").getByRole("link", { name: "Search", exact: true })).toBeVisible();
    await expect(page.getByRole("switch", { name: "Dark theme" })).toBeVisible();

    // Both destinations stay reachable at phone width; the sideways category row moved to the
    // Feed (#16, feed-tab.spec.ts).
    await expect(
      page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Feed" }),
    ).toBeVisible();

    const toggle = reports(page, "1Password data breach");
    const box = await toggle.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    await toggle.tap();
    await expect(page.getByRole("link", { name: ONEPASSWORD, exact: true })).toBeVisible();
  });
});

test("the content security policy lets pictures load only over https, with no referrer", async ({
  page,
}) => {
  const response = await page.goto("/");
  const csp = response!.headers()["content-security-policy"];
  const imgSrc = csp.split(";").map((d) => d.trim()).find((d) => d.startsWith("img-src"));
  expect(imgSrc).toBe("img-src 'self' data: https:");
  expect(csp).toContain("object-src 'none'");
  expect(csp).toContain("frame-ancestors 'none'");
  expect(response!.headers()["referrer-policy"]).toBe("no-referrer");
});
