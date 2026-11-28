// Captures the design-checkpoint screenshots in docs/design/checkpoint/.
//
//   BASE_URL=http://127.0.0.1:3000 node scripts/capture-checkpoint.mjs
//   BASE_URL=... EVENT_PATH=/events/3 ONLY=event LOOKS=light,dark,phone-light,phone-dark node ...
//
// EVENT_PATH adds one event's page (#11) as "event"; SEARCH_PATH (default "/search") sets the
// search page's query (#10); ONLY and LOOKS keep just the named pages and looks. The lookup page
// (#12) is captured with LOOKUP_NAMES (comma-separated) checked and two names on the reader's list.
// Needs a running web app built with SAMPLE_PREVIEW=1 (for /preview and /preview/feed) and an
// API with real ingested events. Full-page images of the incident log, the Feed and search, real
// and sample, each at
// desktop (1440 and 1920), phone and tablet width in light and dark. OUT_DIR writes them elsewhere (to review
// before committing). Times are shown as a reader in London would see them.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "@playwright/test";

const base = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const out =
  process.env.OUT_DIR ??
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../docs/design/checkpoint");
mkdirSync(out, { recursive: true });

const only = (list, names) =>
  names ? list.filter((x) => names.split(",").includes(x.name)) : list;
// The incident log (#18; Featured before it) and the Feed (#16), on the real feed and on the
// sample-data preview; search (#10) and one event page (#11) on the real feed. "log-map" and
// "log-standing" are the log with its map open on the busiest place and with its calendar
// standing, captured at the size of the screen rather than the whole page.
const pages = only(
  [
    { name: "log", path: "/" },
    { name: "log-map", path: "/", act: "map", screen: true },
    { name: "log-standing", path: "/", act: "standing", screen: true },
    { name: "feed", path: "/feed" },
    { name: "search", path: process.env.SEARCH_PATH ?? "/search" },
    { name: "sample-log", path: "/preview" },
    { name: "sample-feed", path: "/preview/feed" },
    ...(process.env.EVENT_PATH ? [{ name: "event", path: process.env.EVENT_PATH }] : []),
    {
      name: "lookup",
      path: "/lookup",
      names: (process.env.LOOKUP_NAMES ?? "1Password,windows 11,Microsoft,Netflix,Zzyzx Holdings")
        .split(",")
        .map((n) => n.trim())
        .filter(Boolean),
    },
  ],
  process.env.ONLY,
);
const looks = only([
  { name: "light", viewport: { width: 1440, height: 900 }, colorScheme: "light" },
  { name: "dark", viewport: { width: 1440, height: 900 }, colorScheme: "dark" },
  // The widest the container grows to (1600px) and a little beyond (#18).
  { name: "wide-light", viewport: { width: 1920, height: 1080 }, colorScheme: "light" },
  { name: "wide-dark", viewport: { width: 1920, height: 1080 }, colorScheme: "dark" },
  {
    name: "phone-light",
    viewport: { width: 390, height: 844 },
    colorScheme: "light",
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  },
  {
    name: "phone-dark",
    viewport: { width: 390, height: 844 },
    colorScheme: "dark",
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  },
  { name: "tablet-light", viewport: { width: 820, height: 1180 }, colorScheme: "light" },
  { name: "tablet-dark", viewport: { width: 820, height: 1180 }, colorScheme: "dark" },
], process.env.LOOKS);

const browser = await chromium.launch();
for (const look of looks) {
  const { name, ...options } = look;
  const context = await browser.newContext({
    reducedMotion: "reduce",
    timezoneId: "Europe/London",
    ...options,
  });
  // Light is the default for every visitor whatever the system setting, so the dark captures
  // choose dark as the theme switch does (next-themes keeps it under "theme").
  const theme = name.endsWith("dark") ? "dark" : "light";
  await context.addInitScript((t) => {
    try {
      localStorage.setItem("theme", t);
      // The lookup page's list (the one watchlist, lib/watchlist.ts), so its panel is not empty.
      localStorage.setItem("compromised:watching:v1", JSON.stringify(["Windows", "1Password"]));
    } catch {}
  }, theme);
  for (const p of pages) {
    const page = await context.newPage();
    await page.goto(base + p.path, { waitUntil: "networkidle" });
    // Hydrated: the UTC fallbacks have been replaced by the reader's local times.
    await page.waitForFunction(
      () => ![...document.querySelectorAll("time")].some((t) => t.textContent?.includes("UTC")),
      null,
      { timeout: 30_000 },
    );
    if (p.names) {
      const field = page.getByRole("combobox", { name: "Companies or products" });
      for (const n of p.names) {
        await field.fill(n);
        await field.press("Enter");
      }
      await page.getByRole("button", { name: /^Check \d+ names?$/ }).click();
      await page.getByRole("region", { name: /^Results for / }).first().waitFor();
      await page.evaluate(() => window.scrollTo(0, 0));
    }
    if (p.act === "map") {
      await page.getByRole("button", { name: "Open the map", exact: true }).click();
      await page.getByRole("list", { name: "Places" }).getByRole("button").first().click();
      await page.waitForTimeout(600);
    }
    if (p.act === "standing") {
      const stand = page.getByRole("button", { name: "Stand the days up as bars" });
      await stand.click();
      await page.waitForTimeout(600);
      // The whole calendar in frame, from its title to the chosen day's list.
      await page.evaluate(() => {
        const title = document.getElementById("calendar-title").closest("section");
        window.scrollTo(0, title.getBoundingClientRect().top + window.scrollY - 24);
      });
      await page.waitForTimeout(300);
    }
    // Open one story's details (the log: the first card with several reports) so the expand is
    // part of the record.
    if (!p.screen) {
      const logCards = await page.getByRole("list", { name: "Incidents" }).getByRole("article").all();
      for (const card of logCards) {
        const line = (await card.getByRole("group", { name: "Actions" }).textContent()) ?? "";
        if (/^[2-9] outlets/.test(line.trim())) {
          await card.getByRole("button", { name: "Details" }).click();
          await card.getByRole("button", { name: "Hide details" }).waitFor();
          break;
        }
      }
    }
    const toggle = page
      .getByRole("region", { name: /(events|posts)$/ })
      .getByRole("button", { name: /^(Technical details|Details)$/ })
      .first();
    if ((await toggle.count()) && (await toggle.isVisible())) await toggle.click();
    // Let lazy pictures below the fold load before the full-page capture.
    await page.evaluate(async () => {
      for (const img of document.querySelectorAll("img")) img.loading = "eager";
      await Promise.all(
        [...document.images].map((img) =>
          img.complete ? null : new Promise((r) => img.addEventListener("load", r, { once: true }) || img.addEventListener("error", r, { once: true })),
        ),
      );
    });
    await page.waitForTimeout(400);
    const file = path.join(out, `${p.name}-${name}.png`);
    if (p.screen) {
      await page.screenshot({ path: file });
      console.log(path.relative(process.cwd(), file));
      await page.close();
      continue;
    }
    // Grow the viewport to the whole page instead of a scrolling full-page capture, so sticky
    // bars stay at the top where a reader sees them.
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.setViewportSize({ width: options.viewport.width, height });
    await page.waitForTimeout(200);
    await page.screenshot({ path: file });
    await page.setViewportSize(options.viewport);
    console.log(path.relative(process.cwd(), file));
    await page.close();
  }
  await context.close();
}
await browser.close();
