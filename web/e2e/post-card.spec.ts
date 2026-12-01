// Browser seam: a post as a card that steps through its sources (#19), on the incident log and
// the Feed. Same seeded database as feed.spec.ts: 1Password has three reports (BleepingComputer,
// Security Affairs, The Hacker News); Flight Centre one (Security Affairs, whose own excerpt says
// the company "is investigating a third-party breach"); the ransomware tab holds attacker claims.
import type { Locator, Page } from "@playwright/test";

import { offline, expect, test } from "./test";

offline();

test.use({ timezoneId: "Europe/London" });

const card = (page: Page, name: string) =>
  page
    .locator("[data-slot=incident-card]")
    .filter({ has: page.getByRole("heading", { name, exact: true }) })
    .first();
const BLEEPING = "1Password customer data stolen after employee GitHub account breach";
const AFFAIRS = "1Password Hacked: Customer Names and Emails Copied, Vaults Untouched";
const HACKER_NEWS = "1Password Hacked, Customer Data and Source Code Stolen in GitHub Account Breach";

/** A sideways swipe with a finger, as the browser reports it. */
async function swipe(target: Locator, dx: number) {
  await target.evaluate((el, dx) => {
    const r = el.getBoundingClientRect();
    const y = r.top + r.height / 2;
    const x = r.left + r.width / 2;
    const at = (type: string, cx: number) =>
      el.dispatchEvent(
        new PointerEvent(type, { bubbles: true, pointerType: "touch", clientX: cx, clientY: y, isPrimary: true }),
      );
    at("pointerdown", x);
    at("pointerup", x + dx);
  }, dx);
}

test("a post with several sources steps through them by pointer, keyboard and touch", async ({ page }) => {
  await page.goto("/");
  const post = card(page, "1Password data breach");
  const title = (name: string) => post.getByRole("link", { name, exact: true });

  // The earliest report first: its headline links to its publisher, and the post says which of
  // how many it is.
  await expect(title(BLEEPING)).toHaveAttribute("href", /^https:\/\/www\.bleepingcomputer\.com\//);
  await expect(post.getByText("1 of 3", { exact: true })).toBeVisible();
  await expect(post.getByRole("link", { name: "Read this report at BleepingComputer" })).toBeVisible();

  // Pointer.
  await post.getByRole("button", { name: "Next report" }).click();
  await expect(title(AFFAIRS)).toBeVisible();
  await expect(post.getByText("2 of 3", { exact: true })).toBeVisible();
  await expect(post.getByRole("link", { name: "Read this report at Security Affairs" })).toHaveAttribute(
    "href",
    /^https:\/\/securityaffairs\.com\//,
  );

  // Keyboard: arrows step while focus is in the post.
  await post.getByRole("button", { name: "Next report" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(title(HACKER_NEWS)).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(title(BLEEPING)).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(title(HACKER_NEWS)).toBeVisible();

  // Touch: a swipe left goes on, a swipe right goes back.
  const picture = post.locator(".scard");
  await swipe(picture, 120);
  await expect(title(AFFAIRS)).toBeVisible();
  await swipe(picture, -120);
  await expect(title(HACKER_NEWS)).toBeVisible();
  // A small or mostly vertical movement is a scroll, not a step.
  await swipe(picture, 20);
  await expect(title(HACKER_NEWS)).toBeVisible();

  // Screen readers hear which report is showing.
  await expect(post.locator("[aria-live=polite]")).toHaveText("Report 3 of 3: The Hacker News");
});

test("the incident's standing stays visible whichever report is showing, and nothing advances on its own", async ({
  page,
}) => {
  await page.goto("/");
  const post = card(page, "1Password data breach");
  const trust = post.locator("[data-slot=trust]");
  for (let i = 0; i < 3; i++) {
    await expect(trust).toContainText("Reported by 3 news outlets");
    await expect(trust.getByLabel(/^Confidence score \d+ out of 100$/)).toBeVisible();
    await expect(trust).toContainText("Sources: BleepingComputer, Security Affairs, The Hacker News");
    await post.getByRole("button", { name: "Next report" }).click();
  }
  // Back on the first, it stays there while a reader reads.
  await expect(post.getByText("1 of 3", { exact: true })).toBeVisible();
  await page.waitForTimeout(2500);
  await expect(post.getByText("1 of 3", { exact: true })).toBeVisible();
});

test("a post with one source shows no stepping, just the way to its report", async ({ page }) => {
  await page.goto("/");
  const post = card(page, "Flight Centre data breach");
  await expect(post.getByRole("button", { name: /report$/ })).toHaveCount(0);
  await expect(post.locator(".scard-bar")).toHaveCount(0);
  await expect(post.getByText(/^\d+ of \d+$/)).toHaveCount(0);
  await expect(post.getByRole("link", { name: "Read this report at Security Affairs" })).toContainText(
    "Read at Security Affairs",
  );
});

test("'Under investigation' shows only when a source says so; a watched company is said neutrally", async ({
  page,
}) => {
  await page.goto("/");
  // Security Affairs: Flight Centre "is investigating a third-party breach".
  await expect(card(page, "Flight Centre data breach").locator("[data-slot=notes]")).toHaveText(
    "Under investigation",
  );
  await expect(card(page, "1Password data breach").locator("[data-slot=notes]")).toHaveCount(0);

  const post = card(page, "1Password data breach");
  await post.getByRole("button", { name: "Watch 1Password" }).click();
  await expect(post.getByRole("button", { name: "Watch 1Password" })).toHaveAttribute("aria-pressed", "true");
  await expect(post.locator("[data-slot=notes]")).toHaveText("On your watch list");
  // Never a claim that the reader is affected or that a breach is still going on.
  const words = (await page.locator("main").innerText()).toLowerCase();
  for (const phrase of ["you are exposed", "you're exposed", "you are compromised", "currently breached"]) {
    expect(words).not.toContain(phrase);
  }
});

test("corner actions come out on hover and on keyboard focus, and fold away again", async ({ page }) => {
  await page.goto("/");
  const post = card(page, "1Password data breach");
  const corner = post.getByRole("group", { name: "More for 1Password data breach" });
  const details = corner.getByRole("button", { name: "Details" });
  await expect(details).toHaveAttribute("tabindex", "-1");

  // Hover.
  await post.locator(".scard").hover();
  await expect(details).toHaveAttribute("tabindex", "0");
  await expect.poll(async () => (await details.boundingBox())!.y).toBeLessThan(
    (await post.locator(".scard").boundingBox())!.y + 20,
  );
  await page.mouse.move(0, 0);
  await expect(details).toHaveAttribute("tabindex", "-1");

  // Keyboard: focus inside the post opens them; Tab reaches them.
  await post.getByRole("button", { name: "Share" }).focus();
  await expect(details).toHaveAttribute("tabindex", "0");
  await details.focus();
  await page.keyboard.press("Enter");
  await expect(post.getByText("CVE identifiers")).toBeVisible();
});

test("the corner's actions sit above the post, inside its column, clear of Watch and Share", async ({
  page,
}) => {
  await page.goto("/");
  const post = card(page, "1Password data breach");
  const picture = (await post.locator(".scard").boundingBox())!;
  await post.locator(".scard").hover();
  const corner = post.getByRole("group", { name: "More for 1Password data breach" });
  // Only what the card's face does not already offer.
  const labels = await corner.getByRole("button").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
  expect(labels).toEqual(["Details", "Show only 1Password", "Copy link"]);
  // Settled on their springs: above the picture's top edge, within its width (so inside the
  // centre column, never under the right column), and clear of the round buttons in its corner.
  await page.waitForTimeout(800);
  const round = [
    (await post.getByRole("button", { name: "Watch 1Password" }).boundingBox())!,
    (await post.getByRole("button", { name: "Share" }).boundingBox())!,
  ];
  for (const b of await corner.getByRole("button").all()) {
    const box = (await b.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(picture.y + 1);
    expect(box.x).toBeGreaterThanOrEqual(picture.x);
    expect(box.x + box.width).toBeLessThanOrEqual(picture.x + picture.width + 1);
    for (const r of round) expect(box.y + box.height <= r.y || box.x + box.width <= r.x).toBe(true);
  }
});

test("Show only narrows the log to the company; Copy link copies the incident's page", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  const post = card(page, "1Password data breach");
  await post.locator(".scard").hover();
  const corner = post.getByRole("group", { name: "More for 1Password data breach" });
  await corner.getByRole("button", { name: "Copy link" }).click();
  await expect(post.locator("[data-slot=copied]")).toHaveText("Link copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/events\/\d+$/);
  await corner.getByRole("button", { name: "Show only 1Password" }).click();
  await expect(page.getByRole("heading", { name: "Incidents at 1Password", level: 2 })).toBeVisible();
  await expect(page).toHaveURL(/\?company=1Password$/);
});

test.describe("with reduced motion, the corner", () => {
  test.use({ reducedMotion: "reduce" });

  test("opens at once, with no spring", async ({ page }) => {
    await page.goto("/");
    const post = card(page, "1Password data breach");
    await post.locator(".scard").hover();
    const details = post.getByRole("group", { name: "More for 1Password data breach" }).getByRole("button", { name: "Details" });
    // A spring takes about half a second to settle; without one the disc is in place at once.
    await page.waitForTimeout(150);
    const early = (await details.boundingBox())!;
    await page.waitForTimeout(800);
    const late = (await details.boundingBox())!;
    expect([early.x, early.y]).toEqual([late.x, late.y]);
  });
});

test.describe("on a touch phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the corner actions are a menu behind the post's 'more' disc", async ({ page }) => {
    await page.goto("/");
    const post = card(page, "1Password data breach");
    await expect(post.getByRole("group", { name: /^More for / })).toBeHidden();
    await post.getByRole("button", { name: "More for 1Password data breach" }).tap();
    const menu = post.getByRole("list", { name: "More for 1Password data breach" });
    await expect(menu.getByRole("button", { name: "Show only 1Password" })).toBeVisible();
    // Focus moves into it, and Escape closes it.
    await expect(menu.getByRole("button", { name: "Details" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    // So does a press anywhere else.
    await post.getByRole("button", { name: "More for 1Password data breach" }).tap();
    await page.locator("h1").tap();
    await expect(menu).toBeHidden();
    await post.getByRole("button", { name: "More for 1Password data breach" }).tap();
    await menu.getByRole("button", { name: "Details" }).tap();
    await expect(post.getByText("CVE identifiers")).toBeVisible();
  });
});

test("an attacker claim never shows a photo, even one its source sent", async ({ page }) => {
  // The seeded database holds no claims; the sample log has one whose source sent a picture.
  await page.route("https://images.example.com/sample/claim-screenshot.png", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: Buffer.from("iVBORw0KGgo=", "base64") }),
  );
  await page.goto("/preview");
  const post = page
    .locator("[data-slot=incident-card]")
    .filter({ has: page.locator('[data-slot=trust][data-status="claimed"]') })
    .first();
  await expect(post.locator("[data-slot=trust]")).toContainText("Claimed by attackers, not confirmed");
  await expect(post.locator(".scard img")).toHaveCount(0);
  await expect(post.locator(".scard [data-media]")).toHaveCount(1);
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("stepping changes the report at once, with no fade", async ({ page }) => {
    await page.goto("/");
    const post = card(page, "1Password data breach");
    await post.getByRole("button", { name: "Next report" }).click();
    const title = post.locator(".scard-title");
    expect(await title.evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
  });
});

test("Watch keeps a company in this browser across a reload, and Watching narrows the log to it", async ({
  page,
}) => {
  await page.goto("/");
  const watch = card(page, "1Password data breach").getByRole("button", { name: "Watch 1Password" });
  await expect(watch).toHaveAttribute("aria-pressed", "false");
  await watch.click();
  await expect(watch).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(
    card(page, "1Password data breach").getByRole("button", { name: "Watch 1Password" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("navigation", { name: "Sift incidents" }).getByRole("button", { name: "Watching" }).click();
  await expect(page).toHaveURL(/\/\?watching=1$/);
  await expect(
    page.getByRole("list", { name: /incidents/i }).getByRole("article").getByRole("heading"),
  ).toHaveText(["1Password data breach"]);
});

test.describe("when the browser refuses local storage", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new DOMException("blocked", "SecurityError");
        },
      });
    });
  });

  test("Watch still works for as long as the page is open, and nothing breaks", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    const watch = card(page, "Flight Centre data breach").getByRole("button", { name: /^Watch / });
    await watch.click();
    await expect(watch).toHaveAttribute("aria-pressed", "true");
    await page.reload();
    await expect(
      card(page, "Flight Centre data breach").getByRole("button", { name: /^Watch / }),
    ).toHaveAttribute("aria-pressed", "false");
    expect(errors).toEqual([]);
  });
});

test("Share uses the browser's share sheet where there is one, with the incident's own page", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __shared?: ShareData };
    Object.defineProperty(navigator, "share", {
      value: (data: ShareData) => {
        w.__shared = data;
        return Promise.resolve();
      },
    });
  });
  await page.goto("/");
  await card(page, "1Password data breach").getByRole("button", { name: "Share" }).click();
  const shared = await page.evaluate(() => (window as unknown as { __shared?: ShareData }).__shared);
  expect(shared?.title).toBe("1Password data breach");
  expect(shared?.url).toMatch(/^http:\/\/[^/]+\/events\/\d+$/);
});

test("without a share sheet, Share copies the link and says so, and nothing moves", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "share", { value: undefined });
  });
  await page.goto("/");
  const post = card(page, "1Password data breach");
  const row = () =>
    post.locator(".scard-top").evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x + window.scrollX, y: r.y + window.scrollY, width: r.width, height: r.height };
    });
  const before = await row();
  await post.getByRole("button", { name: "Share" }).click();
  await expect(post.locator(".scard-top").getByRole("status")).toHaveText("Link copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/events\/\d+$/);
  expect(await row()).toEqual(before);
});

test("the old Feed's addresses land on the first page with their view, and the address follows the sidebar", async ({
  page,
}) => {
  await page.goto("/feed?tab=research");
  await expect(page).toHaveURL(/\/\?tab=research$/);
  const sift = page.getByRole("navigation", { name: "Sift incidents" });
  await expect(sift.getByRole("button", { name: "Research" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: "Research", level: 2 })).toBeVisible();
  // Research shows its own list in place: the research tab's one seeded event, not the log's
  // incidents.
  const shown = page.getByRole("list", { name: /incidents/i }).getByRole("article");
  await expect(shown).toHaveCount(1);
  await expect(
    shown.locator(".scard-title").getByRole("link", {
      name: "SYS010 malware abuses browser management to spy on Gmail, Outlook",
    }),
  ).toBeVisible();

  await sift.getByRole("button", { name: "Trending" }).click();
  await expect(page).toHaveURL(/\/\?tab=trending$/);
  await expect(page.getByText("Ranked by how many independent sources covered each event")).toBeVisible();
  await sift.getByRole("button", { name: "All incidents" }).click();
  await expect(page).toHaveURL(/\/$/);
  // The Feed is in no navigation any more.
  await expect(page.getByRole("navigation", { name: "Primary" }).first().getByRole("link")).toHaveText([
    "Incidents",
    "Lookup",
    "How we score",
  ]);
});

test("a release (#21) is named by its title, says what it holds, and steps through many reports on one track", async ({
  page,
}) => {
  await page.goto("/preview");
  const name = "Fabrikam's security updates for Fabrikam OS, 10 November 2026: 18 flaws";
  const post = card(page, name);
  await expect(post).toHaveAttribute("data-release", "patch_release");
  // Its one plain line, beneath the picture.
  await expect(post.locator("[data-slot=what-happened]")).toHaveText(
    "Fabrikam fixed 18 flaws in Fabrikam OS on 10 November 2026; 3 are critical and none is known to be used in attacks.",
  );
  // Eighteen reports: one track filled to the place, not eighteen slivers.
  await expect(post.getByText("1 of 18", { exact: true })).toBeVisible();
  await expect(post.locator(".scard-bar")).toHaveCount(0);
  await expect(post.locator(".scard-track")).toHaveCount(1);
  await post.getByRole("button", { name: "Next report" }).click();
  await expect(post.getByText("2 of 18", { exact: true })).toBeVisible();
});
