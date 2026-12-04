// Browser seam: company logos from Brandfetch's Logo API (#20), on the web server started with a
// client ID (playwright.config.ts, "chromium-logos"). No test contacts Brandfetch: every request
// to cdn.brandfetch.io is answered here with shapes drawn for the suite (no real company's logo),
// or with the 404 the site asks for when a brand is unknown. The posts' tiles are light (#23), so
// they ask for a logo's dark version. Same seeded database as feed.spec.ts: 1Password (no photo;
// Simple Icons has its mark), Windows (no photo; Brandfetch's logo for it is wrong, so never
// asked), Adobe (a publisher photo that loads).
import type { Locator, Page, Request } from "@playwright/test";

import { brandfetchClientId } from "./env";
import { offline, expect, test } from "./test";

offline();

// A square icon: a dark square with a light disc. And a wide logo in its light version: a light
// bar with a dark notch. Drawn for the suite.
const ICON = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" fill="#222"/><circle cx="48" cy="48" r="28" fill="#eee"/></svg>`;
const WIDE = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="100" viewBox="0 0 400 100"><rect width="400" height="100" rx="20" fill="#eee"/><rect x="30" y="30" width="40" height="40" fill="#222"/></svg>`;

type Asked = { url: URL; referer: string | undefined };

/** Answers cdn.brandfetch.io: `known` domains get the drawn shapes, every other one a 404. */
async function brandfetch(page: Page, known: string[]) {
  const asked: Asked[] = [];
  await page.route(
    (url) => url.hostname === "cdn.brandfetch.io",
    async (route) => {
      const request: Request = route.request();
      const url = new URL(request.url());
      asked.push({ url, referer: await request.headerValue("referer") ?? undefined });
      const domain = url.pathname.split("/")[2];
      if (!known.includes(domain)) return route.fulfill({ status: 404, body: "" });
      const wide = url.pathname.endsWith("/logo");
      return route.fulfill({ status: 200, contentType: "image/svg+xml", body: wide ? WIDE : ICON });
    },
  );
  return asked;
}

const ONEPASSWORD = "1Password customer data stolen after employee GitHub account breach";
const WINDOWS = "[Synthetic test item] Windows zero-day exploited in attacks";
const ADOBE = "[Synthetic test item] Adobe confirms data breach exposing customer records";

const card = (page: Page, name: string) =>
  page.locator("[data-slot=card]").filter({ has: page.getByRole("heading", { name, exact: true }) }).first();

/** The image has loaded: it is in view (logos load lazily) and has its own pixels. */
async function loaded(img: Locator) {
  await img.scrollIntoViewIfNeeded();
  await expect
    .poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
    .toBe(true);
}

test("a company's logo on a post's neutral tile comes from Brandfetch in its dark version on the light theme, hotlinked with only the site's origin as referrer", async ({
  page,
}) => {
  const asked = await brandfetch(page, ["1password.com"]);
  await page.goto("/everything");
  const post = card(page, ONEPASSWORD);

  const tile = post.locator("[data-slot=tile] img[data-logo=brandfetch]");
  await expect(tile).toHaveAttribute("alt", "1Password logo");
  await expect(tile).toHaveAttribute("referrerpolicy", "origin");
  await loaded(tile);
  await expect(tile).toBeVisible();
  expect(new URL((await tile.getAttribute("src")) ?? "").pathname).toBe(
    // the tile is the quiet picture ground since the owner's colour scheme (2026-12-03), so on the
    // light theme the dark version of the logo
    "/domain/1password.com/w/640/h/640/theme/dark/fallback/404/logo",
  );

  // Every address carries the client ID and asks for a 404 when the brand is unknown; every
  // request sent the site's origin and nothing of the page's path.
  const origin = new URL(page.url()).origin;
  expect(asked.length).toBeGreaterThan(0);
  for (const { url, referer } of asked) {
    expect(url.protocol).toBe("https:");
    expect(url.searchParams.get("c")).toBe(brandfetchClientId);
    expect(url.pathname).toContain("/fallback/404/");
    expect(referer).toBe(`${origin}/`);
  }
});

test("publisher photos keep sending no referrer beside the logos", async ({ page }) => {
  await brandfetch(page, ["1password.com", "adobe.com"]);
  await page.goto("/everything");
  const photo = card(page, ADOBE).locator("img.post-pic-img");
  await expect(photo).toHaveAttribute("referrerpolicy", "no-referrer");
  await loaded(card(page, ONEPASSWORD).locator("img[data-logo=brandfetch]"));
  const withOrigin = await page.locator("img").evaluateAll((imgs) =>
    (imgs as HTMLImageElement[])
      .filter((img) => img.referrerPolicy === "origin")
      .map((img) => ({ logo: img.dataset.logo, host: new URL(img.src).hostname })),
  );
  expect(withOrigin.length).toBeGreaterThan(0);
  for (const img of withOrigin) expect(img).toEqual({ logo: "brandfetch", host: "cdn.brandfetch.io" });
  const photos = await page.locator("img:not([data-logo])").evaluateAll((imgs) =>
    (imgs as HTMLImageElement[])
      .filter((img) => !new URL(img.src).hostname.match(/^(127\.0\.0\.1|localhost)$/))
      .map((img) => img.referrerPolicy),
  );
  expect(photos.length).toBeGreaterThan(0);
  for (const policy of photos) expect(policy).toBe("no-referrer");
});

test("an unknown brand falls back to the Simple Icons mark in the same box", async ({ page }) => {
  await brandfetch(page, []);
  await page.goto("/everything");
  const post = card(page, ONEPASSWORD);
  const box = await post.locator(".post-pic").boundingBox();
  await expect(post.locator("[data-slot=tile] svg[data-logo=simple-icons]")).toBeVisible();
  await expect(post.getByRole("img", { name: "1Password logo" })).toBeVisible();
  await expect(post.locator("img[data-logo]")).toHaveCount(0);
  expect(await post.locator(".post-pic").boundingBox()).toEqual(box);
});

test("a brand Brandfetch draws wrongly (Windows, Office, Juniper) is never asked for: a wrong logo is worse than a name", async ({
  page,
}) => {
  const asked = await brandfetch(page, ["windows.com", "office.com", "juniper.net"]);
  await page.goto("/everything");
  const post = card(page, WINDOWS);
  await post.scrollIntoViewIfNeeded();
  await expect(post.locator("img[data-logo=brandfetch]")).toHaveCount(0);
  await expect(post.locator("[data-slot=tile]")).toBeVisible();
  expect(asked.some(({ url }) => /windows\.com|office\.com|juniper\.net/.test(url.pathname))).toBe(false);
});

test("a logo is never stretched: it keeps its own shape inside the tile, clear of the edges", async ({ page }) => {
  await brandfetch(page, ["1password.com"]);
  await page.goto("/everything");
  const post = card(page, ONEPASSWORD);
  const tile = post.locator("[data-slot=tile] img[data-logo=brandfetch]");
  await loaded(tile);
  expect(await tile.evaluate((el) => getComputedStyle(el).objectFit)).toBe("contain");
  const art = (await post.locator(".post-pic").boundingBox())!;
  const img = (await tile.boundingBox())!;
  expect(img.width).toBeLessThanOrEqual(art.width * 0.62);
  expect(img.x).toBeGreaterThan(art.x + art.width * 0.15);
});

test("the companies hit most show their logo in the round mark", async ({ page }) => {
  await brandfetch(page, ["1password.com"]);
  await page.goto("/trends");
  const mark = page.locator("[data-avatar] img[data-logo=brandfetch]").first();
  await expect(mark).toHaveAttribute("referrerpolicy", "origin");
  await loaded(mark);
  await expect(mark).toBeVisible();
});

test("an attacker claim nobody else reported shows the company's name, never its logo", async ({ page }) => {
  // The labelled sample preview: its claim (Tailspin Logistics) and its hospital outage
  // (Woodgrove Hospital) both have a web address.
  const asked = await brandfetch(page, ["tailspin.example", "woodgrove.example"]);
  await page.goto("/preview");
  await expect
    .poll(() => asked.some(({ url }) => url.pathname.includes("woodgrove.example")))
    .toBe(true);
  expect(asked.some(({ url }) => url.pathname.includes("tailspin.example"))).toBe(false);
});
