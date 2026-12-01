// Browser seam: company logos from Brandfetch's Logo API (#20), on the web server started with a
// client ID (playwright.config.ts, "chromium-logos"). No test contacts Brandfetch: every request
// to cdn.brandfetch.io is answered here with shapes drawn for the suite (no real company's logo),
// or with the 404 the site asks for when a brand is unknown. Same seeded database as
// feed.spec.ts: 1Password (no photo; Simple Icons has its mark), Windows (no photo, no Simple
// Icons mark), Adobe (a publisher photo that loads), Slack (a photo that fails).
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

const card = (page: Page, name: string) =>
  page
    .locator("[data-slot=incident-card]")
    .filter({ has: page.getByRole("heading", { name, exact: true }) })
    .first();

/** The image has loaded: it is in view (logos load lazily) and has its own pixels. */
async function loaded(img: Locator) {
  await img.scrollIntoViewIfNeeded();
  await expect
    .poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
    .toBe(true);
}

test("a company's logo comes from Brandfetch on the tile and in the round mark, hotlinked with only the site's origin as referrer", async ({
  page,
}) => {
  const asked = await brandfetch(page, ["1password.com"]);
  await page.goto("/");
  const post = card(page, "1Password data breach");

  // The tile: the full logo in its light version, on the card's dark ground, named for readers.
  const tile = post.locator(".scard-tile img[data-logo=brandfetch]");
  await expect(tile).toHaveAttribute("alt", "1Password logo");
  await expect(tile).toHaveAttribute("referrerpolicy", "origin");
  await loaded(tile);
  await expect(tile).toBeVisible();
  expect(new URL(await tile.getAttribute("src") ?? "").pathname).toBe(
    "/domain/1password.com/w/640/h/640/theme/light/fallback/404/logo",
  );

  // The round mark in the pill: the square icon, decorative beside the written name.
  const mark = post.locator("[data-avatar] img[data-logo=brandfetch]");
  await expect(mark).toHaveAttribute("alt", "");
  await expect(mark).toHaveAttribute("referrerpolicy", "origin");
  await loaded(mark);
  expect(new URL(await mark.getAttribute("src") ?? "").pathname).toBe(
    "/domain/1password.com/w/96/h/96/fallback/404/icon",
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
  await page.goto("/");
  const photo = card(page, "Adobe data breach").locator("img.scard-img");
  await expect(photo).toHaveAttribute("referrerpolicy", "no-referrer");
  await expect(photo).not.toHaveAttribute("data-logo", /.*/);
  // Only logo images carry the origin referrer.
  await expect(page.locator("img[referrerpolicy=origin]").first()).toBeAttached();
  const withOrigin = await page.locator("img").evaluateAll((imgs) =>
    (imgs as HTMLImageElement[])
      .filter((img) => img.referrerPolicy === "origin")
      .map((img) => ({ logo: img.dataset.logo, host: new URL(img.src).hostname })),
  );
  expect(withOrigin.length).toBeGreaterThan(0);
  for (const img of withOrigin) expect(img).toEqual({ logo: "brandfetch", host: "cdn.brandfetch.io" });
  const photos = await page.locator("img:not([data-logo])").evaluateAll((imgs) =>
    (imgs as HTMLImageElement[]).filter((img) => !new URL(img.src).hostname.match(/^(127\.0\.0\.1|localhost)$/)).map((img) => img.referrerPolicy),
  );
  expect(photos.length).toBeGreaterThan(0);
  for (const policy of photos) expect(policy).toBe("no-referrer");
});

test("an unknown brand falls back to the Simple Icons mark, then to the lettermark, in the same box", async ({
  page,
}) => {
  await brandfetch(page, []);
  await page.goto("/");

  // 1Password: Brandfetch says 404, Simple Icons has its mark.
  const onepassword = card(page, "1Password data breach");
  const box = await onepassword.locator(".scard").boundingBox();
  await expect(onepassword.locator(".scard-tile svg[data-logo=simple-icons]")).toBeVisible();
  await expect(onepassword.getByRole("img", { name: "1Password logo" })).toBeVisible();
  await expect(onepassword.locator("[data-avatar] svg[data-logo=simple-icons]")).toBeVisible();
  await expect(onepassword.locator("img[data-logo]")).toHaveCount(0);
  expect(await onepassword.locator(".scard").boundingBox()).toEqual(box);

  // Windows: Brandfetch says 404 and Simple Icons has no mark: the lettermark, on the tile and
  // in the round mark.
  const windows = card(page, "Windows zero-day flaw");
  await windows.scrollIntoViewIfNeeded();
  await expect(windows.locator(".scard-tile-letter")).toHaveText("W");
  await expect(windows.locator("[data-avatar]")).toHaveText("W");
  await expect(windows.locator("img[data-logo]")).toHaveCount(0);
});

test("the tile asks for the light logo for its dark ground in both themes, and the logos stay visible", async ({
  page,
}) => {
  await brandfetch(page, ["1password.com"]);
  await page.goto("/");
  const post = card(page, "1Password data breach");
  const tile = post.locator(".scard-tile img[data-logo=brandfetch]");
  const mark = post.locator("[data-avatar] img[data-logo=brandfetch]");
  await loaded(tile);
  const light = { tile: await tile.getAttribute("src"), mark: await mark.getAttribute("src") };
  const ground = () => post.locator(".scard-tile").evaluate((el) => getComputedStyle(el).backgroundColor);
  const onLight = await ground();

  await page.getByRole("switch", { name: "Dark theme" }).click();
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  // The card's ground is the same dark in both themes, so the same light logo is right for both.
  expect(await ground()).toBe(onLight);
  await expect(tile).toHaveAttribute("src", light.tile!);
  await expect(mark).toHaveAttribute("src", light.mark!);
  await expect(tile).toBeVisible();
  await expect(mark).toBeVisible();
  expect(await tile.evaluate((el) => getComputedStyle(el).opacity)).not.toBe("0");
});

test("a logo is never stretched: it keeps its own shape inside the tile, clear of the edges", async ({
  page,
}) => {
  await brandfetch(page, ["1password.com"]);
  await page.goto("/");
  const post = card(page, "1Password data breach");
  const tile = post.locator(".scard-tile img[data-logo=brandfetch]");
  await loaded(tile);
  const fit = await tile.evaluate((el) => getComputedStyle(el).objectFit);
  expect(fit).toBe("contain");
  const art = (await post.locator(".scard-tile").boundingBox())!;
  const img = (await tile.boundingBox())!;
  expect(img.width).toBeLessThanOrEqual(art.width * 0.5);
  expect(img.x).toBeGreaterThan(art.x + art.width * 0.2);
});

test("the companies hit most show their logo in the round mark", async ({ page }) => {
  await brandfetch(page, ["1password.com"]);
  await page.goto("/");
  const row = page.getByRole("button", { name: /1Password/ }).filter({ has: page.locator("[data-avatar]") });
  const mark = row.locator("img[data-logo=brandfetch]");
  await expect(mark).toHaveAttribute("referrerpolicy", "origin");
  await loaded(mark);
  await expect(mark).toBeVisible();
});

test("an attacker claim nobody else reported shows the lettermark, never the company's logo", async ({
  page,
}) => {
  // The labelled sample preview: its claim (Tailspin Logistics) and its hospital outage
  // (Woodgrove Hospital) both have a web address.
  const asked = await brandfetch(page, ["tailspin.example", "woodgrove.example"]);
  await page.goto("/preview");
  const claim = page
    .locator("[data-slot=incident-card]")
    .filter({ has: page.locator('[data-slot=trust][data-status="claimed"]') })
    .first();
  await expect(claim.locator(".scard-tile-letter")).toHaveText("T");
  await expect(claim.locator("[data-avatar]")).toHaveAttribute("data-avatar", "lettermark");
  await expect(claim.locator("[data-logo]")).toHaveCount(0);

  // A reported incident on the same page does wear its logo; the claim's address is never asked.
  const reported = page
    .locator("[data-slot=incident-card]")
    .filter({ hasText: "Woodgrove Hospital" })
    .first();
  await reported.scrollIntoViewIfNeeded();
  await loaded(reported.locator(".scard-tile img[data-logo=brandfetch]"));
  expect(asked.some(({ url }) => url.pathname.includes("woodgrove.example"))).toBe(true);
  expect(asked.some(({ url }) => url.pathname.includes("tailspin.example"))).toBe(false);
});
