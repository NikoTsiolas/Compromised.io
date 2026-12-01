// Browser seam: the first page (the incident log since #18) against the API and a database
// seeded with the real BleepingComputer, Security Affairs and The Hacker News captures plus
// synthetic items (see api/tests/fixtures/*/README.md). All three outlets covered the 1Password
// breach. The globe, calendar and the log's own rules are in incident-log.spec.ts.
// Times are checked in New York so that "local time" is visibly not UTC.
import { apiPort } from "./env";
import { offline, expect, test, type Page } from "./test";

offline();


test.use({ timezoneId: "America/New_York" });

const API = `http://127.0.0.1:${apiPort}`;
const api = async <T,>(path: string): Promise<T> => (await fetch(`${API}${path}`)).json();

const ONEPASSWORD =
  "1Password customer data stolen after employee GitHub account breach";
const SYNTHETIC_MARKUP =
  "[Synthetic test item] Builds < 2.4 & AT&T breach renders as text";
const ADOBE = "[Synthetic test item] Adobe confirms data breach exposing customer records";
const SLACK = "[Synthetic test item] Slack data breach exposes workspace messages";

// The first page is the incident log (#18): each incident is a post called by the event itself
// (its title, 2026-12-01), its evidence naming every outlet with a link to its report.
const cards = (page: Page) => page.getByRole("list", { name: /incidents/i }).getByRole("article");
const card = (page: Page, name: string) =>
  cards(page).filter({ has: page.getByRole("heading", { name, exact: true }) });
const openDetails = async (page: Page, name: string) => {
  await card(page, name).getByRole("button", { name: "Details" }).click();
};

test("the log lists the incidents in which an organisation was hit, newest first, each called by its headline", async ({
  page,
}) => {
  const { events } = await api<{ events: { title: string; organization_hit: boolean; published_at: string }[] }>(
    "/v1/events?limit=100",
  );
  const expected = events
    .filter((e) => e.organization_hit)
    .sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at))
    .map((e) => e.title);
  await page.goto("/");

  await expect(cards(page).getByRole("heading")).toHaveText(expected.slice(0, 24));
  // The headline opens the incident's page; each outlet opens its own report.
  await expect(card(page, ONEPASSWORD).getByRole("heading").getByRole("link")).toHaveAttribute(
    "href",
    /^\/events\/\d+$/,
  );
  const outlet = card(page, ONEPASSWORD).getByRole("link", { name: "BleepingComputer", exact: true });
  await expect(outlet).toHaveAttribute(
    "href",
    "https://www.bleepingcomputer.com/news/security/1password-customer-data-stolen-after-employee-github-account-breach/",
  );
  await expect(outlet).toHaveAttribute("target", "_blank");
  await expect(outlet).toHaveAttribute("rel", "noopener noreferrer");
});

test("an incident covered by several outlets names each once, as a link to its report", async ({
  page,
}) => {
  await page.goto("/");
  const evidence = card(page, ONEPASSWORD).getByRole("group", { name: "Evidence" });
  await expect(evidence).toHaveText(
    "Reported by 3 news outlets. Read at BleepingComputer, Security Affairs and The Hacker News.",
  );
  await expect(evidence.getByRole("link", { name: "Security Affairs" })).toHaveAttribute(
    "href",
    "https://securityaffairs.com/204031/cyber-crime/1password-hacked-customer-names-and-emails-copied-vaults-untouched.html",
  );
  await expect(evidence.getByRole("link", { name: "The Hacker News" })).toHaveAttribute(
    "title",
    "1Password Hacked, Customer Data and Source Code Stolen in GitHub Account Breach",
  );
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

  await openDetails(page, ONEPASSWORD);
  const time = card(page, ONEPASSWORD).locator("dd time").first();
  await expect(time).toHaveAttribute("datetime", "2026-11-25T21:33:33Z");
  // 21:33 UTC is 16:33 in New York.
  await expect(time).toHaveText("25 Nov 2026, 16:33 EST");
  expect(problems.filter((p) => /hydrat/i.test(p))).toEqual([]);
});

test("a publisher's own image is loaded from the publisher, credited, with no referrer", async ({
  page,
}) => {
  await page.goto("/");

  const adobe = card(page, ADOBE);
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
  // The credit is a caption beneath the picture, at every width.
  await expect(adobe.locator("figcaption")).toHaveText("Image: SecurityWeek");
});

test("an incident whose image is broken or missing gets the organisation's mark on a band instead", async ({
  page,
}) => {
  await page.goto("/");

  // Broken image URL: the lettermark band replaces it and the credit goes with it.
  const slack = card(page, SLACK);
  await slack.scrollIntoViewIfNeeded();
  await expect(slack.locator(".scard")).toHaveAttribute("data-media", "tile");
  await expect(slack.locator(".scard")).toHaveText("S");
  await expect(slack.locator("img")).toHaveCount(0);
  await expect(slack.getByText(/^Image:/)).toHaveCount(0);

  // No image that loads, and a logo the catalog can resolve: the company's logo.
  const onepassword = card(page, ONEPASSWORD);
  await expect(onepassword.locator(".scard")).toHaveAttribute("data-media", "tile");
  await expect(onepassword.locator(".scard").getByRole("img", { name: "1Password logo" })).toBeVisible();
});

test("type is Helvetica Neue first, with monospace for times", async ({ page }) => {
  await page.goto("/");
  const first = card(page, ONEPASSWORD);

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
  const first = card(page, ONEPASSWORD);

  await expect(first).not.toContainText("Not yet assessed");
  await expect(first.getByRole("group", { name: "Evidence" })).toContainText("Reported by 3 news outlets");
  // The employee's GitHub account "was hacked", so the attack vector is a compromised account
  // (in the post's details). No source named a threat actor, so the details name none.
  await openDetails(page, ONEPASSWORD);
  const details = first.locator("[data-slot=details]");
  await expect(details).toContainText("HowCompromised account");
  await expect(details.locator("dl").first()).not.toContainText("Named by a source");
  await expect(page.getByText("Sample data")).toHaveCount(0);
});

test("text from the API is rendered as text, never as markup", async ({ page }) => {
  await page.goto("/");

  // The event's headline, as text.
  await expect(page.getByRole("heading", { name: SYNTHETIC_MARKUP, exact: true })).toBeVisible();
  expect(
    await page.evaluate(() => (window as { __injected?: number }).__injected),
  ).toBeUndefined();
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

  test("the calendar, then the incidents, then the overview, all within the screen", async ({ page }) => {
    await page.goto("/");

    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);

    const top = async (name: string) =>
      (await page.getByRole("region", { name }).boundingBox())!.y;
    // The calendar first, then the incidents, then (after the whole feed) the globe and the chart.
    expect(await top("Incidents each day")).toBeLessThan(await top("Latest incidents"));
    expect(await top("Latest incidents")).toBeLessThan(await top("Where the organisations hit are based"));
    expect(await top("Where the organisations hit are based")).toBeLessThan(await top("Flaws attackers are using"));

    await expect(page.getByRole("banner").getByRole("link", { name: "Search", exact: true })).toBeVisible();
    await expect(page.getByRole("switch", { name: "Dark theme" })).toBeVisible();

    // The destinations stay reachable at phone width.
    await expect(
      page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Lookup" }),
    ).toBeVisible();

    // The post's own actions are big enough to press.
    const watch = card(page, ONEPASSWORD).getByRole("button", { name: "Watch 1Password" });
    expect((await watch.boundingBox())!.height).toBeGreaterThanOrEqual(40);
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
