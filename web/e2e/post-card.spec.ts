// Browser seam: a full post (#19, restructured 2026-12-01), as search and the lookup show it
// (since #23 the first page shows cards; picture stepping returns with the incident page). Same seeded database as feed.spec.ts: 1Password has three reports
// (BleepingComputer, Security Affairs, The Hacker News); Flight Centre one (Security Affairs,
// whose own excerpt says the company "is investigating a third-party breach"). The sample preview
// has a disputed Adatum Messaging incident whose two reports each sent a picture, an attacker
// claim whose source sent one, and a vendor's release.
import type { Page } from "@playwright/test";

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

test("a post without several pictures shows no stepping, and the evidence reaches every report", async ({ page }) => {
  await page.goto("/search?view=full");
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
  await page.goto("/search?view=full");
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
  await page.goto("/search?view=full");
  const post = card(page, ONEPASSWORD);
  // The fan's group, found by its markup: folded, nothing in it is drawn.
  const corner = post.locator(".cact-fan");
  // Only what the post's foot does not already offer.
  await expect(corner.locator("button, a")).toHaveCount(2);
  const labels = await corner.locator("button, a").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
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
  for (const b of await corner.locator("button, a").all()) {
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
  await page.goto("/search?view=full");
  const post = card(page, ONEPASSWORD);
  await post.getByRole("button", { name: "Details" }).click();
  await expect(post.getByRole("button", { name: "Details" })).toHaveAttribute("aria-expanded", "true");
  await expect(post.getByText("CVE identifiers")).toBeVisible();

  await post.getByRole("heading").hover();
  const corner = post.getByRole("group", { name: `More for ${ONEPASSWORD}` });
  await corner.getByRole("button", { name: "Copy link" }).click();
  await expect(post.locator("[data-slot=copied]")).toHaveText("Link copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/events\/\d+$/);
  await corner.getByRole("link", { name: "Show only 1Password" }).click();
  await expect(page.getByRole("heading", { name: "Everything about 1Password", level: 1 })).toBeVisible();
  await expect(page).toHaveURL(/\/everything\?company=1Password$/);
});

test.describe("with reduced motion, the corner", () => {
  test.use({ reducedMotion: "reduce" });

  test("opens at once, with no spring", async ({ page }) => {
    await page.goto("/search?view=full");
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
    await page.goto("/search?view=full");
    const post = card(page, ONEPASSWORD);
    await expect(post.getByRole("group", { name: /^More for / })).toBeHidden();
    const more = post.getByRole("button", { name: `More for ${ONEPASSWORD}` });
    await more.tap();
    const menu = post.getByRole("list", { name: `More for ${ONEPASSWORD}` });
    await expect(menu.getByRole("link", { name: "Show only 1Password" })).toBeVisible();
    // Focus moves into it, and Escape closes it.
    await expect(menu.getByRole("link", { name: "Show only 1Password" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    // So does a press anywhere else.
    await more.tap();
    await page.locator("main").tap({ position: { x: 4, y: 4 } });
    await expect(menu).toBeHidden();
    await more.tap();
    await menu.getByRole("link", { name: "Show only 1Password" }).tap();
    await expect(page.getByRole("heading", { name: "Everything about 1Password", level: 1 })).toBeVisible();
  });
});


test("Watch keeps a company in this browser across a reload, and Watching narrows the log to it", async ({
  page,
}) => {
  await page.goto("/search?view=full");
  const watch = card(page, ONEPASSWORD).getByRole("button", { name: "Watch 1Password" });
  await expect(watch).toHaveAttribute("aria-pressed", "false");
  await watch.click();
  await expect(watch).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(card(page, ONEPASSWORD).getByRole("button", { name: "Watch 1Password" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  // My services lists what this browser watches.
  await page.goto("/my-services");
  await expect(page.getByRole("list", { name: "Incidents you watch" }).getByRole("heading")).toHaveText([ONEPASSWORD]);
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
    await page.goto("/search?view=full");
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
  await page.goto("/search?view=full");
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
  await page.goto("/search?view=full");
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


