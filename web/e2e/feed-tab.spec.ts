// Browser seam: the Feed tab (#16). Option A's timeline posts inside Option C's shell: categories
// and a browser-kept Watching list on the left, posts in the middle, widgets on the right; on
// phones a bottom tab bar. Same seeded database as feed.spec.ts (real BleepingComputer, Security
// Affairs and The Hacker News captures plus synthetic items).
import { apiPort } from "./env";
import type { Locator } from "@playwright/test";

import { offline, expect, test, type Page } from "./test";

offline();

test.use({ timezoneId: "America/New_York" });

const ONEPASSWORD =
  "1Password customer data stolen after employee GitHub account breach";
const FLIGHT_CENTRE =
  "Australia’s Flight Centre Data Breach Exposes Customer Records and Passport Details";
const SYNTHETIC_ZERO_DAY = "[Synthetic test item] Windows zero-day exploited in attacks";
const SYNTHETIC_CRITICAL = "[Synthetic test item] Critical Chrome flaw fixed in security update";
const SYNTHETIC_MARKUP = "[Synthetic test item] Builds < 2.4 & AT&T breach renders as text";
const SYNTHETIC_ADOBE =
  "[Synthetic test item] Adobe confirms data breach exposing customer records";
const SYNTHETIC_SLACK = "[Synthetic test item] Slack data breach exposes workspace messages";

const ALL_IN_ORDER = [
  FLIGHT_CENTRE,
  ONEPASSWORD,
  SYNTHETIC_ZERO_DAY,
  SYNTHETIC_CRITICAL,
  SYNTHETIC_MARKUP,
  SYNTHETIC_ADOBE,
  SYNTHETIC_SLACK,
];

const posts = (page: Page) => page.getByRole("region", { name: /posts$/ }).getByRole("article");
/** The incident names the API gives a tab, newest first: a post's heading is its incident's name (#19). */
const names = async (tab = "all"): Promise<string[]> =>
  (
    (await (await fetch(`http://127.0.0.1:${apiPort}/v1/events?tab=${tab}&limit=100`)).json()) as {
      events: { name: string }[];
    }
  ).events.map((e) => e.name);
/** The corner actions come out on hover (#19); Details is one of them. */
const openDetails = async (story: Locator) => {
  await story.locator(".scard").hover();
  await story.getByRole("button", { name: "Details" }).click();
};
const post = (page: Page, headline: string) =>
  posts(page).filter({ has: page.getByRole("link", { name: headline, exact: true }) });
const primaryNav = (page: Page) => page.getByRole("navigation", { name: "Primary" });

test("the header reaches the incident log and the Feed, each with its own URL", async ({ page }) => {
  await page.goto("/");
  await expect(primaryNav(page).getByRole("link", { name: "Incidents" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await primaryNav(page).getByRole("link", { name: "Feed" }).click();
  await expect(page).toHaveURL(/\/feed$/);
  await expect(primaryNav(page).getByRole("link", { name: "Feed" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  // Every event, newest first, as posts named for the incident; nothing is held back.
  await expect(posts(page).getByRole("heading")).toHaveText(await names());
  await expect(posts(page).getByRole("link", { name: ALL_IN_ORDER[0], exact: true })).toBeVisible();

  await primaryNav(page).getByRole("link", { name: "Incidents" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("region", { name: "Where the organisations hit are based" })).toBeVisible();
});

test("the incident log carries no category tabs; the Feed does", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("tab")).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Categories" })).toHaveCount(0);

  await page.goto("/feed");
  await expect(
    page.getByRole("navigation", { name: "Categories" }).getByRole("link"),
  ).toHaveText(["All", "Breaches", "Ransomware", "Under attack", "Update now", "Research", "Trending"]);
});

test("a post is all picture: the incident on top, the showing report at the foot, its standing beneath", async ({
  page,
}) => {
  await page.goto("/feed");
  const chrome = post(page, SYNTHETIC_CRITICAL);

  // On the picture, top: the company's mark, the incident's name and its kind and date.
  await expect(chrome.locator("[data-avatar]")).toHaveAttribute("data-avatar", /logo|lettermark/);
  await expect(chrome.getByRole("heading")).toHaveText(/^Chrome /);
  await expect(chrome.locator(".scard-names small")).toContainText("First reported");
  // At the foot, the report's own headline, linking to the publisher.
  const link = chrome.getByRole("link", { name: SYNTHETIC_CRITICAL, exact: true });
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  // Beneath the picture: the labelled AI summary, the advice from the source and the trust line.
  await expect(chrome).toContainText(
    "AI summarySynthetic summary: a serious flaw in Chrome has been fixed in an update.",
  );
  await expect(chrome).toContainText(/Advice from source ?Synthetic action: install the latest Chrome update\./);
  await expect(chrome.locator(".scard [data-media]")).toHaveCount(1);
  await expect(chrome.getByLabel("Trust")).toContainText("/100");
});

test("sources are named once per post, in the trust line, on both tabs", async ({ page }) => {
  // On the Feed a post is found by its headline; on the incident log (#18) a card by its name.
  const once = async (headline: string, name?: string) => {
    const story = page
      .getByRole("article")
      .filter({
        has: name
          ? page.getByRole("heading", { name, exact: true })
          : page.getByRole("link", { name: headline, exact: true }),
      })
      .first();
    await expect(story.getByLabel("Trust")).toContainText(
      "Sources: BleepingComputer, Security Affairs, The Hacker News",
    );
    // Technical details are closed, so each name appears exactly once in what is shown.
    const text = await story.innerText();
    expect(text.split("Security Affairs").length - 1).toBe(1);
    expect(text).not.toMatch(/\+\d+ sources?/);
  };
  await page.goto("/feed");
  await once(ONEPASSWORD);
  await page.goto("/");
  await once(ONEPASSWORD, "1Password data breach");
});

test("every post has a picture: the publisher's photo or a tile of exactly the same size", async ({
  page,
}) => {
  await page.goto("/feed");
  const media = posts(page).locator(".scard");
  await expect(media).toHaveCount(ALL_IN_ORDER.length);
  // Load every lazy picture, so each has settled into a photo or a tile.
  for (const box of await media.all()) await box.scrollIntoViewIfNeeded();

  const sizes = await media.evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return `${Math.round(r.width)}x${Math.round(r.height)}`;
    }),
  );
  expect(new Set(sizes).size).toBe(1);
  expect(sizes[0]).not.toBe("0x0");

  // The synthetic Adobe item's image loads: a credited photo. Slack's is broken: a tile.
  const adobe = post(page, SYNTHETIC_ADOBE);
  await expect(adobe.getByRole("img", { name: "Picture from SecurityWeek" })).toBeVisible();
  await expect(adobe.getByText("Image: SecurityWeek")).toBeVisible();
  await post(page, SYNTHETIC_SLACK).scrollIntoViewIfNeeded();
  await expect(post(page, SYNTHETIC_SLACK).locator("[data-media]")).toHaveAttribute(
    "data-media",
    /lettermark|logo/,
  );
  // No post is text only.
  for (const p of await posts(page).all()) {
    await expect(p.locator(".scard [data-media]")).toHaveCount(1);
  }
});

test("Watch and Share are on the post's face; Details and more come out of its corner; nothing invented", async ({
  page,
}) => {
  await page.goto("/feed");
  const story = post(page, ONEPASSWORD);
  await expect(story.getByRole("button", { name: "Watch 1Password" })).toBeVisible();
  await expect(story.getByRole("button", { name: "Share" })).toBeVisible();
  // Folded away until the pointer is on the post (or focus is in it): out of the tab order.
  const corner = story.getByRole("group", { name: /^More for / });
  await expect(corner.getByRole("button", { name: "Details" })).toHaveAttribute("tabindex", "-1");
  await story.locator(".scard").hover();
  await expect(corner.getByRole("button", { name: "Details" })).toHaveAttribute("tabindex", "0");
  await expect(corner.getByRole("link", { name: "More about 1Password" })).toHaveAttribute(
    "href",
    "/search?q=1Password",
  );
  const page_ = (await page.locator("main").innerText()).toLowerCase();
  for (const word of ["like", "repl", "repost", "follower", "views", "retweet"]) {
    expect(page_).not.toContain(word);
  }
});

test("Details opens the technical details in place, with a link to the event page, and closes again", async ({
  page,
}) => {
  await page.goto("/feed");
  const story = post(page, ONEPASSWORD);
  await expect(story.getByText("CVE identifiers")).toBeHidden();
  await openDetails(story);
  await expect(story.getByRole("button", { name: "Hide details" })).toHaveAttribute("aria-pressed", "true");
  await expect(story.getByText("CVE identifiers")).toBeVisible();
  await expect(
    story.getByRole("link", {
      name: "1Password Hacked: Customer Names and Emails Copied, Vaults Untouched",
    }),
  ).toBeVisible();
  // Local time, not UTC: 21:33 UTC is 16:33 in New York.
  await expect(story.getByText("25 Nov 2026, 16:33 EST")).toBeVisible();
  // The open panel also leads to the event's own page (#11).
  await expect(story.getByRole("link", { name: "Open the event page" })).toHaveAttribute(
    "href",
    /^\/events\/\d+$/,
  );
  await story.getByRole("button", { name: "Hide details" }).click();
  await expect(story.getByText("CVE identifiers")).toBeHidden();
});

test("the open Details panel's link opens the event page", async ({ page }) => {
  await page.goto("/feed");
  const story = post(page, ONEPASSWORD);
  await openDetails(story);
  await story.getByRole("link", { name: "Open the event page" }).click();
  await expect(page).toHaveURL(/\/events\/\d+$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(ONEPASSWORD);
});

test("categories filter the Feed, each with its own URL, Trending included", async ({
  page,
}) => {
  await page.goto("/feed");
  const categories = page.getByRole("navigation", { name: "Categories" });
  const category = (name: string) => categories.getByRole("link", { name, exact: true });
  await expect(category("All")).toHaveAttribute("aria-current", "page");

  await category("Research").click();
  await expect(page).toHaveURL(/\/feed\?tab=research$/);
  await expect(category("Research")).toHaveAttribute("aria-current", "page");
  await expect(posts(page).getByRole("heading")).toHaveText(await names("research"));

  await category("Under attack").click();
  await expect(page).toHaveURL(/\/feed\?tab=under-attack$/);
  await expect(posts(page).getByRole("heading")).toHaveText(await names("under-attack"));

  await category("Breaches").click();
  await expect(posts(page).getByRole("heading")).toHaveText(await names("breaches"));

  // Trending (#10) is a real category now; its order depends on the clock (the last 72 hours),
  // so it lists ranked posts or says nothing is trending. The API seam checks the order.
  await category("Trending").click();
  await expect(page).toHaveURL(/\/feed\?tab=trending$/);
  await expect(category("Trending")).toHaveAttribute("aria-current", "page");
  await expect(page.getByText(/coming soon/i)).toHaveCount(0);
  const trending = page.getByRole("region", { name: "Trending posts" });
  await expect(
    trending.getByRole("article").first().or(trending.getByText("Nothing is trending right now")),
  ).toBeVisible();

  await category("All").click();
  await expect(page).toHaveURL(/\/feed$/);
  await expect(posts(page)).toHaveCount(ALL_IN_ORDER.length);
});

test("Search is the real search page (#10), not a placeholder", async ({ page }) => {
  const response = await page.goto("/search");
  expect(response!.status()).toBe(200);
  await expect(page.getByText(/coming soon/i)).toHaveCount(0);
  await expect(page.getByRole("searchbox", { name: "Search events" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Search results" })).toBeVisible();
});

const watchingList = (page: Page) =>
  page.getByRole("list", { name: "Watched companies" }).filter({ visible: true });

test("Watch keeps a company in this browser, across a reload, and the Watching list filters the Feed", async ({
  page,
}) => {
  await page.goto("/feed");
  const watch = post(page, ONEPASSWORD).getByRole("button", { name: "Watch 1Password" });
  await expect(watch).toHaveAttribute("aria-pressed", "false");
  await watch.click();
  await expect(watch).toHaveAttribute("aria-pressed", "true");
  // Said in words beneath the picture, never that the reader is exposed.
  await expect(post(page, ONEPASSWORD).locator("[data-slot=notes]")).toHaveText("On your watch list");
  await expect(watchingList(page).getByRole("listitem")).toHaveText([/^1Password1 post on this page/]);

  await page.reload();
  await expect(
    post(page, ONEPASSWORD).getByRole("button", { name: "Watch 1Password" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(watchingList(page).getByRole("listitem")).toHaveCount(1);

  await page.getByRole("link", { name: "Show only these" }).click();
  await expect(page).toHaveURL(/\/feed\?watching=1$/);
  await expect(posts(page).getByRole("heading")).toHaveText(["1Password data breach"]);

  await page.getByRole("button", { name: "Stop watching 1Password" }).click();
  await expect(posts(page)).toHaveCount(0);
  await expect(page.getByText("You are not watching any company yet")).toBeVisible();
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

  test("Watch and the Watching list still work for as long as the page is open", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/feed");
    const watch = post(page, FLIGHT_CENTRE).getByRole("button", { name: /^Watch / });
    await watch.click();
    await expect(watch).toHaveAttribute("aria-pressed", "true");
    await expect(watchingList(page).getByRole("listitem")).toHaveCount(1);

    // Nothing could be kept, so a reload starts empty, and nothing breaks.
    await page.reload();
    await expect(post(page, FLIGHT_CENTRE).getByRole("button", { name: /^Watch / })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(errors).toEqual([]);
  });
});

test("Share uses the browser's share sheet where there is one", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __shared?: ShareData };
    Object.defineProperty(navigator, "share", {
      value: (data: ShareData) => {
        w.__shared = data;
        return Promise.resolve();
      },
    });
  });
  await page.goto("/feed");
  await post(page, ONEPASSWORD).getByRole("button", { name: "Share" }).click();
  const shared = await page.evaluate(() => (window as unknown as { __shared?: ShareData }).__shared);
  // The incident's own page, the same on the log and the Feed (#19).
  expect(shared?.title).toBe("1Password data breach");
  expect(shared?.url).toMatch(/^http:\/\/[^/]+\/events\/\d+$/);
});

test("without a share sheet, Share copies the link and says so", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "share", { value: undefined });
  });
  await page.goto("/feed");
  const story = post(page, ONEPASSWORD);
  // Where the post's top row sits on the page (not the viewport, which scrolls to the button).
  const row = () =>
    story
      .locator(".scard-top")
      .evaluate((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.x + window.scrollX, y: r.y + window.scrollY, width: r.width, height: r.height, sx: window.scrollX };
      });
  const before = await row();
  await story.getByRole("button", { name: "Share" }).click();
  await expect(story.getByRole("status")).toHaveText("Link copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/events\/\d+$/);
  // The confirmation floats above the button: the row does not move, and nothing scrolls sideways.
  expect(await row()).toEqual(before);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  ).toBe(0);
});

test("on desktop: categories left, posts in the middle, widgets right", async ({ page }) => {
  await page.goto("/feed");
  const nav = (await page.getByRole("navigation", { name: "Categories" }).boundingBox())!;
  const main = (await page.getByRole("region", { name: "All posts" }).boundingBox())!;
  const rail = (await page.getByRole("complementary", { name: "Widgets" }).boundingBox())!;
  expect(nav.x + nav.width).toBeLessThanOrEqual(main.x);
  expect(main.x + main.width).toBeLessThanOrEqual(rail.x);
  await expect(page.getByRole("navigation", { name: "Tab bar" })).toBeHidden();
  // The rail's side switch belongs to Featured; here the left column is the navigation.
  await expect(page.getByRole("button", { name: /^Move widgets/ })).toHaveCount(0);
});

test("motion uses the shared tokens and stops under reduced motion", async ({ page }) => {
  await page.goto("/feed");
  const headline = posts(page).first().getByRole("heading").getByRole("link");
  expect(await headline.evaluate((el) => getComputedStyle(el).transitionDuration)).not.toBe("0s");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  expect(await headline.evaluate((el) => getComputedStyle(el).transitionDuration)).toBe("0s");
  await expect(posts(page).first().locator("[data-fade-word]")).toHaveCount(0);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

  test("categories scroll sideways, the tab bar leads to every place, and nothing is covered", async ({
    page,
  }) => {
    await page.goto("/feed");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBe(0);
    // On phones the tab bar carries the destinations; the masthead leaves out its own row (#18).
    await expect(primaryNav(page).filter({ visible: true })).toHaveCount(0);

    const row = page.getByRole("tablist", { name: "Sections" });
    expect(
      await row.evaluate((el) => el.parentElement!.scrollWidth > el.parentElement!.clientWidth),
    ).toBe(true);
    await page.getByRole("tab", { name: "Under attack" }).tap();
    await expect(page).toHaveURL(/\/feed\?tab=under-attack$/);
    await expect(posts(page).getByRole("heading")).toHaveText(await names("under-attack"));
    await page.getByRole("tab", { name: "All" }).tap();
    await expect(posts(page)).toHaveCount(ALL_IN_ORDER.length);

    const bar = page.getByRole("navigation", { name: "Tab bar" });
    expect(
      await bar.getByRole("link").evaluateAll((els) => els.map((el) => el.getAttribute("aria-label"))),
    ).toEqual([
      "Incidents",
      "Feed",
      "Search",
      "Lookup",
      "Watching",
      "Charts",
    ]);
    await expect(bar.getByRole("link", { name: "Feed" })).toHaveAttribute("aria-current", "page");
    for (const box of await bar.getByRole("link").all()) {
      expect((await box.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }

    // The widgets wait behind Charts.
    await expect(page.getByRole("complementary", { name: "Widgets" })).toBeHidden();

    // Scrolled to the end, the last post's standing sits above the tab bar.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const last = posts(page).last().locator("[data-slot=trust]");
    const lastBox = (await last.boundingBox())!;
    const barBox = (await bar.locator(".tbb").boundingBox())!;
    expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(barBox.y);

    // On a phone the post's controls are round and big enough to press, and nothing hovers:
    // the "more" disc opens the corner actions as a menu.
    const first = posts(page).first();
    for (const name of [/^Watch /, /^Share$/, /^More for /]) {
      const box = (await first.getByRole("button", { name }).first().boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
    await first.getByRole("button", { name: /^More for / }).tap();
    await first.getByRole("list", { name: /^More for / }).getByRole("button", { name: "Details" }).tap();
    await expect(first.getByText("CVE identifiers")).toBeVisible();

    await bar.getByRole("link", { name: "Charts" }).tap();
    await expect(page).toHaveURL(/\/feed\?view=charts$/);
    await expect(page.getByRole("complementary", { name: "Widgets" })).toBeVisible();
    await expect(posts(page).first()).toBeHidden();

    await bar.getByRole("link", { name: "Watching" }).tap();
    await expect(page).toHaveURL(/\/feed\?watching=1$/);
    await expect(page.getByText("You are not watching any company yet")).toBeVisible();

    // Search leads to the real search page (#10), which keeps the tab bar.
    await bar.getByRole("link", { name: "Search" }).tap();
    await expect(page).toHaveURL(/\/search$/);
    await expect(page.getByRole("searchbox", { name: "Search events" })).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Tab bar" }).getByRole("link", { name: "Search" }),
    ).toHaveAttribute("aria-current", "page");
  });
});

test.describe("on a tablet", () => {
  test.use({ viewport: { width: 820, height: 1180 }, hasTouch: true });

  test("categories in a left column beside the posts, widgets behind Charts", async ({ page }) => {
    await page.goto("/feed");
    const nav = (await page.getByRole("navigation", { name: "Categories" }).boundingBox())!;
    const main = (await page.getByRole("region", { name: "All posts" }).boundingBox())!;
    expect(nav.x + nav.width).toBeLessThanOrEqual(main.x);
    await expect(page.getByRole("navigation", { name: "Tab bar" })).toBeVisible();
    await expect(page.getByRole("complementary", { name: "Widgets" })).toBeHidden();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBe(0);
  });
});

for (const theme of ["light", "dark"] as const) {
  test(`text on the Feed meets WCAG AA contrast in the ${theme} theme`, async ({ page }) => {
    await page.addInitScript((t) => {
      try {
        localStorage.setItem("theme", t);
      } catch {}
    }, theme);
    await page.setViewportSize({ width: 820, height: 1180 });
    await page.goto("/feed");
    await expect(posts(page).first()).toBeVisible();
    // Every visible text node in the header, navigation, posts and tab bar, against the first
    // opaque background behind it (pictures excluded: their credit chip is measured by
    // scripts/contrast.mjs against the worst case).
    const { failures, checked } = await page.evaluate(() => {
      const parse = (c: string) => {
        const m = c.match(/rgba?\(([^)]+)\)/);
        if (!m) return null;
        const [r, g, b, a = "1"] = m[1].split(/[ ,/]+/).filter(Boolean);
        return [Number(r), Number(g), Number(b), Number(a)];
      };
      const lum = ([r, g, b]: number[]) => {
        const f = (v: number) => {
          const c = v / 255;
          return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };
      const background = (el: Element | null): number[] => {
        for (let e = el; e; e = e.parentElement) {
          const c = parse(getComputedStyle(e).backgroundColor);
          if (c && c[3] > 0.5) return c;
        }
        return [255, 255, 255, 1];
      };
      const out: string[] = [];
      let checked = 0;
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const el = n.parentElement!;
        if (!n.textContent?.trim() || el.closest("[data-slot=aspect-ratio], [aria-hidden=true], .sr-only, script, style"))
          continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === "hidden" || Number(cs.opacity) === 0 || !el.getClientRects().length) continue;
        const fg = parse(cs.color)!;
        const bg = background(el);
        const [hi, lo] = [lum(fg), lum(bg)].sort((a, b) => b - a);
        const ratio = (hi + 0.05) / (lo + 0.05);
        checked++;
        if (ratio < 4.5) out.push(`${ratio.toFixed(2)} "${n.textContent.trim().slice(0, 40)}"`);
      }
      return { failures: out, checked };
    });
    expect(checked).toBeGreaterThan(100);
    expect(failures).toEqual([]);
  });
}
