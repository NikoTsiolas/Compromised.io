// Browser seam: a post (#19, restructured 2026-12-01), on the incident log, in search and at the
// head of an event's page. Same seeded database as feed.spec.ts: 1Password has three reports
// (BleepingComputer, Security Affairs, The Hacker News); Flight Centre one (Security Affairs,
// whose own excerpt says the company "is investigating a third-party breach"). The sample preview
// has a disputed Adatum Messaging incident whose two reports each sent a picture, an attacker
// claim whose source sent one, and a vendor's release.
import type { Locator, Page } from "@playwright/test";

import { PNG } from "./images";
import { offline, expect, test } from "./test";

offline();

test.use({ timezoneId: "Europe/London" });

const card = (page: Page, name: string) =>
  page
    .locator("[data-slot=incident-card]")
    .filter({ has: page.getByRole("heading", { name, exact: true }) })
    .first();
const ONEPASSWORD = "1Password customer data stolen after employee GitHub account breach";
const FLIGHT_CENTRE = "Australia’s Flight Centre Data Breach Exposes Customer Records and Passport Details";
const ADATUM = "Adatum Messaging denies report that user chats were leaked";

/** The sample pictures, served so they load. */
const servePictures = (page: Page) =>
  page.route(/^https:\/\/images\.example\.com\/sample\//, (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: PNG }),
  );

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

test("a post with several pictures steps through them by pointer, keyboard and touch, and never on its own", async ({
  page,
}) => {
  await servePictures(page);
  await page.goto("/preview");
  const post = card(page, ADATUM);
  const picture = post.getByRole("img", { name: /^Picture from / });
  await expect(post.getByText("1 of 2", { exact: true })).toBeVisible();
  // Whichever report's picture shows first, the other is one step away.
  const first = (await picture.getAttribute("alt"))!;
  const second = first === "Picture from Example Wire" ? "Picture from Sample Times" : "Picture from Example Wire";
  await expect(post.locator("figcaption")).toContainText(`Image: ${first.replace("Picture from ", "")}`);

  // Pointer.
  await post.getByRole("button", { name: "Next picture" }).click();
  await expect(picture).toHaveAccessibleName(second);
  await expect(post.getByText("2 of 2", { exact: true })).toBeVisible();

  // Keyboard: arrows step while focus is in the picture's row.
  await post.getByRole("button", { name: "Next picture" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(picture).toHaveAccessibleName(first);

  // Touch: a swipe left goes on, a swipe right goes back; a small movement is a scroll.
  const frame = post.locator(".scard");
  await swipe(frame, -120);
  await expect(picture).toHaveAccessibleName(second);
  await swipe(frame, 120);
  await expect(picture).toHaveAccessibleName(first);
  await swipe(frame, 20);
  await expect(picture).toHaveAccessibleName(first);

  // Screen readers hear which picture is showing; nothing advances while a reader reads.
  await expect(post.locator("[aria-live=polite]")).toHaveText(`Picture 1 of 2, from ${first.replace("Picture from ", "")}`);
  await page.waitForTimeout(2500);
  await expect(post.getByText("1 of 2", { exact: true })).toBeVisible();
});

test("a post without several pictures shows no stepping, and the evidence reaches every report", async ({ page }) => {
  await page.goto("/");
  const post = card(page, ONEPASSWORD);
  await expect(post.getByRole("button", { name: /picture$/ })).toHaveCount(0);
  await expect(post.getByText(/^\d+ of \d+$/)).toHaveCount(0);
  const outlets = post.getByRole("group", { name: "Evidence" }).getByRole("link");
  await expect(outlets).toHaveText(["BleepingComputer", "Security Affairs", "The Hacker News"]);
  await expect(outlets.nth(1)).toHaveAttribute("href", /^https:\/\/securityaffairs\.com\//);
  // Each outlet's link names its report in its title.
  await expect(outlets.first()).toHaveAttribute("title", ONEPASSWORD);
});

test("'Under investigation' shows only when a source says so; a watched company is said neutrally", async ({
  page,
}) => {
  await page.goto("/");
  // Security Affairs: Flight Centre "is investigating a third-party breach".
  await expect(card(page, FLIGHT_CENTRE).locator("[data-slot=note]")).toHaveText(["Under investigation"]);
  await expect(card(page, ONEPASSWORD).locator("[data-slot=note]")).toHaveCount(0);

  const post = card(page, ONEPASSWORD);
  await post.getByRole("button", { name: "Watch 1Password" }).click();
  await expect(post.getByRole("button", { name: "Watch 1Password" })).toHaveAttribute("aria-pressed", "true");
  await expect(post.getByRole("button", { name: "Watch 1Password" })).toHaveText("Watching 1Password");
  await expect(post.locator("[data-slot=note]")).toHaveText(["On your watch list"]);
  // Never a claim that the reader is affected or that a breach is still going on.
  const words = (await page.locator("main").innerText()).toLowerCase();
  for (const phrase of ["you are exposed", "you're exposed", "you are compromised", "currently breached"]) {
    expect(words).not.toContain(phrase);
  }
});

test("corner actions come out on hover and on keyboard focus, sit above the post inside its column, and fold away", async ({
  page,
}) => {
  await page.goto("/");
  const post = card(page, ONEPASSWORD);
  // The fan's group, found by its markup: folded, nothing in it is drawn.
  const corner = post.locator(".cact-fan");
  // Only what the post's foot does not already offer.
  await expect(corner.locator("button")).toHaveCount(2);
  const labels = await corner.locator("button").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
  expect(labels).toEqual(["Show only 1Password", "Copy link"]);
  // Folded, the buttons are not drawn, so they are found by their label rather than their role.
  const copy = corner.locator('button[aria-label="Copy link"]');
  await expect(copy).toHaveAttribute("tabindex", "-1");
  await expect(copy).toBeHidden();

  // Hover: out of the corner, above the headline and within the post's width.
  const headline = (await post.getByRole("heading").boundingBox())!;
  const width = (await post.boundingBox())!;
  await post.getByRole("heading").hover();
  await expect(copy).toHaveAttribute("tabindex", "0");
  await page.waitForTimeout(800);
  for (const b of await corner.locator("button").all()) {
    const box = (await b.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(headline.y + 1);
    expect(box.x).toBeGreaterThanOrEqual(width.x);
    expect(box.x + box.width).toBeLessThanOrEqual(width.x + width.width + 1);
  }
  await page.mouse.move(0, 0);
  await expect(copy).toHaveAttribute("tabindex", "-1");

  // Keyboard: focus on the post's headline opens them.
  await post.getByRole("heading").getByRole("link").focus();
  await expect(copy).toHaveAttribute("tabindex", "0");
});

test("Details opens the technical facts in place; Show only narrows the log; Copy link copies the incident's page", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  const post = card(page, ONEPASSWORD);
  await post.getByRole("button", { name: "Details" }).click();
  await expect(post.getByRole("button", { name: "Details" })).toHaveAttribute("aria-expanded", "true");
  await expect(post.getByText("CVE identifiers")).toBeVisible();

  await post.getByRole("heading").hover();
  const corner = post.getByRole("group", { name: `More for ${ONEPASSWORD}` });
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
    const post = card(page, ONEPASSWORD);
    await post.getByRole("heading").hover();
    const copy = post.getByRole("group", { name: `More for ${ONEPASSWORD}` }).getByRole("button", { name: "Copy link" });
    // A spring takes about half a second to settle; without one the disc is in place at once.
    await page.waitForTimeout(150);
    const early = (await copy.boundingBox())!;
    await page.waitForTimeout(800);
    const late = (await copy.boundingBox())!;
    expect([early.x, early.y]).toEqual([late.x, late.y]);
  });
});

test.describe("on a touch phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the corner's actions are a menu behind the post's More", async ({ page }) => {
    await page.goto("/");
    const post = card(page, ONEPASSWORD);
    await expect(post.getByRole("group", { name: /^More for / })).toBeHidden();
    const more = post.getByRole("button", { name: `More for ${ONEPASSWORD}` });
    await more.tap();
    const menu = post.getByRole("list", { name: `More for ${ONEPASSWORD}` });
    await expect(menu.getByRole("button", { name: "Show only 1Password" })).toBeVisible();
    // Focus moves into it, and Escape closes it.
    await expect(menu.getByRole("button", { name: "Show only 1Password" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    // So does a press anywhere else.
    await more.tap();
    await page.locator("h1").tap();
    await expect(menu).toBeHidden();
    await more.tap();
    await menu.getByRole("button", { name: "Show only 1Password" }).tap();
    await expect(page.getByRole("heading", { name: "Incidents at 1Password", level: 2 })).toBeVisible();
  });
});

test("an attacker claim is a text post: no photo, even one its source sent, and no picture at all", async ({
  page,
}) => {
  await servePictures(page);
  await page.goto("/preview");
  // An attacker claim nobody else reported is not in Incidents; it is under Ransomware.
  await page
    .getByRole("navigation", { name: "Sift incidents" })
    .getByRole("group", { name: "Type" })
    .getByRole("button", { name: "Ransomware" })
    .click();
  const post = page
    .locator("[data-slot=incident-card]")
    .filter({ has: page.locator('[data-slot=trust][data-status="claimed"]') })
    .first();
  await expect(post.locator("[data-slot=trust]")).toContainText("Claimed by attackers, not confirmed");
  await expect(post.locator("img")).toHaveCount(0);
  await expect(post.locator(".scard")).toHaveCount(0);
});

test("Watch keeps a company in this browser across a reload, and Watching narrows the log to it", async ({
  page,
}) => {
  await page.goto("/");
  const watch = card(page, ONEPASSWORD).getByRole("button", { name: "Watch 1Password" });
  await expect(watch).toHaveAttribute("aria-pressed", "false");
  await watch.click();
  await expect(watch).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(card(page, ONEPASSWORD).getByRole("button", { name: "Watch 1Password" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("navigation", { name: "Sift incidents" }).getByRole("button", { name: "Watching" }).click();
  await expect(page).toHaveURL(/\/\?watching=1$/);
  await expect(page.getByRole("list", { name: /incidents/i }).getByRole("article").getByRole("heading")).toHaveText([
    ONEPASSWORD,
  ]);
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
    const watch = card(page, FLIGHT_CENTRE).getByRole("button", { name: /^Watch / });
    await watch.click();
    await expect(watch).toHaveAttribute("aria-pressed", "true");
    await page.reload();
    await expect(card(page, FLIGHT_CENTRE).getByRole("button", { name: /^Watch / })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(errors).toEqual([]);
  });
});

test("Share uses the browser's share sheet where there is one, with the incident's own page", async ({ page }) => {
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
  await card(page, ONEPASSWORD).getByRole("button", { name: "Share" }).click();
  const shared = await page.evaluate(() => (window as unknown as { __shared?: ShareData }).__shared);
  expect(shared?.title).toBe(ONEPASSWORD);
  expect(shared?.url).toMatch(/^http:\/\/[^/]+\/events\/\d+$/);
});

test("without a share sheet, Share copies the link and says so, and nothing moves", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "share", { value: undefined });
  });
  await page.goto("/");
  const post = card(page, ONEPASSWORD);
  const row = () =>
    post.locator(".scard-actions").evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x + window.scrollX, y: r.y + window.scrollY, width: r.width, height: r.height };
    });
  const before = await row();
  await post.getByRole("button", { name: "Share" }).click();
  await expect(post.locator(".scard-actions").getByRole("status").filter({ hasText: "Link copied" })).toHaveCount(1);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/events\/\d+$/);
  expect(await row()).toEqual(before);
});

test("the old Feed's addresses land on the first page with their view, and the address follows the sidebar", async ({
  page,
}) => {
  await page.goto("/feed?tab=research");
  const sift = page.getByRole("navigation", { name: "Sift incidents" });
  await expect(sift.getByRole("group", { name: "View" }).getByRole("button", { name: "Research" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByRole("heading", { name: "Research", level: 2 })).toBeVisible();
  // Research shows its own list in place: the research tab's one seeded event.
  const shown = page.getByRole("list", { name: /incidents/i }).getByRole("article");
  await expect(shown).toHaveCount(1);
  await expect(
    shown.getByRole("heading", { name: "SYS010 malware abuses browser management to spy on Gmail, Outlook" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/\?view=research$/);

  await sift.getByRole("group", { name: "Sort" }).getByRole("button", { name: "Trending" }).click();
  await expect(page).toHaveURL(/\/\?view=research&sort=trending$/);
  await expect(page.getByText("Ranked by how many independent sources covered each")).toBeVisible();
  await sift.getByRole("group", { name: "View" }).getByRole("button", { name: "Incidents" }).click();
  await sift.getByRole("group", { name: "Sort" }).getByRole("button", { name: "Latest" }).click();
  await expect(page).toHaveURL(/\/$/);
  // The Feed is in no navigation any more.
  await expect(page.getByRole("navigation", { name: "Primary" }).first().getByRole("link")).toHaveText([
    "Incidents",
    "Lookup",
    "How we score",
  ]);
});

test("a release (#21) says what it holds and is a text post, in the Vulnerabilities view", async ({ page }) => {
  await page.goto("/preview");
  await page
    .getByRole("navigation", { name: "Sift incidents" })
    .getByRole("group", { name: "View" })
    .getByRole("button", { name: "Vulnerabilities" })
    .click();
  const post = page.locator("[data-slot=incident-card][data-release=patch_release]").first();
  await expect(post).toBeVisible();
  // Its one plain line, then its evidence; no picture to push them down.
  await expect(post.locator("[data-slot=what-happened]")).toHaveText(
    "Fabrikam fixed 18 flaws in Fabrikam OS on 10 November 2026; 3 are critical and none is known to be used in attacks.",
  );
  await expect(post.locator(".scard")).toHaveCount(0);
  await expect(post.getByRole("group", { name: "Evidence" }).getByRole("link")).not.toHaveCount(0);
});
