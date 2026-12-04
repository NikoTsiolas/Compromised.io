// Browser seam: the incident page as version 1 lays it out (#29, direction D1, picked by the owner
// on 2026-12-02): the headline, who was hit and the actions; the verdict across the full width;
// then What to do (tickable steps, remembered) leading the main column, with what happened, what
// was involved, how sure this is, the timeline and the reactions under it, and the side column
// beside it. Seeded as feed.spec.ts: the real 1Password story (a victim, general guidance, no
// photo served in the suite), the synthetic Chrome flaw (a source's advice) and the synthetic
// Adobe breach (whose steps and reactions only the counting test touches), the real Okta story
// (research, no one hit, no verdict). Signed in through the development mail sink, as
// account.spec.ts does; no email is ever sent.
import type { Browser, BrowserContextOptions } from "@playwright/test";

import { signInWith } from "./sign-in";
import { servePublisherImages } from "./images";
import { expect, offline, test, type Page } from "./test";

offline();

const ONEPASSWORD = "1Password customer data stolen after employee GitHub account breach";
const CHROME = "[Synthetic test item] Critical Chrome flaw fixed in security update";
const ADOBE = "[Synthetic test item] Adobe confirms data breach exposing customer records";
const OKTA = "Okta Links ShinyHunters-Associated Vishing Group to New INCEPTION Data Leak Site";

async function open(page: Page, title: string) {
  await page.goto("/everything");
  await page.getByRole("heading", { name: title, exact: true }).first().getByRole("link").click();
  await expect(page).toHaveURL(/\/events\/\d+$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
}

/** A second reader in a browser of their own, offline and waiting for hydration as `page` does. */
async function reader(browser: Browser, options: BrowserContextOptions = {}): Promise<Page> {
  const page = await (await browser.newContext(options)).newPage();
  await servePublisherImages(page);
  for (const name of ["goto", "reload"] as const) {
    const original = page[name].bind(page) as (...args: unknown[]) => Promise<unknown>;
    (page as unknown as Record<string, unknown>)[name] = async (...args: unknown[]) => {
      const response = await original(...args);
      await page.waitForFunction(() => document.documentElement.dataset.hydrated !== undefined).catch(() => {});
      return response;
    };
  }
  return page;
}

const section = (page: Page, id: string) => page.locator(`[data-section=${id}]`);

// A statement that the reader was hit, which the page never makes. A playbook step that asks the
// reader to check what the company says ("Check whether 1Password says you are affected") is an
// instruction, not that statement.
const NOT_ABOUT_YOU = /(?<!says )you (are|were|may be) (affected|compromised|exposed)/i;

const VERDICTS = ["Act now", "Worth checking", "No action needed", "Not enough known yet"];


test("an incident reads top to bottom: the verdict, the headline, what the verdict means, who was hit, then the first thing to do", async ({ page }) => {
  // Since 2026-12-03 the header is Home's lead story: the verdict's pill, the headline, the
  // verdict's one plain sentence, who was hit, then the action the reader followed from Home.
  await open(page, ONEPASSWORD);
  const main = page.getByRole("main");
  await expect(main.locator("[data-slot=kind]")).toHaveText(/^Breach\s*·\s*First reported \d{1,2} [A-Z][a-z]{2} \d{4}/);
  await expect(main.locator("[data-slot=status]")).toHaveText("1Password was hit by a data breach.");
  // One primary action, and it is the organisation's.
  await expect(main.locator("[data-slot=primary]")).toHaveCount(1);
  await expect(main.locator("[data-slot=primary]")).toHaveAccessibleName("Watch 1Password");

  // The verdict: one of the four levels, for the organisation's customers, with its caution.
  await expect(main.locator("[data-slot=verdict-pill] #verdict-level")).toHaveText(new RegExp(`^(${VERDICTS.join("|")})$`));
  const verdict = main.locator("[data-slot=verdict]");
  await expect(verdict.locator("[data-slot=verdict-for]")).toContainText("for customers of 1Password in general");
  await expect(verdict.locator("[data-slot=verdict-caution]")).toContainText("not about you");

  // In that order, and the first thing to do is the first step's short label, leading to the steps.
  const y = async (sel: string) => (await main.locator(sel).first().boundingBox())!.y;
  const order = [
    await y("[data-slot=verdict-pill]"),
    await y("h1"),
    await y("[data-slot=verdict]"),
    await y("[data-slot=status]"),
    await y("[data-slot=first-action]"),
  ];
  expect([...order].sort((a, b) => a - b)).toEqual(order);
  const first = main.locator("[data-slot=first-step-link]");
  await expect(first).toHaveAttribute("href", "#event-do-part");
  expect(((await first.textContent()) ?? "").trim().split(/\s+/).length).toBeLessThanOrEqual(4);
  const firstStep = section(page, "event-do").getByRole("list", { name: "Steps" }).getByRole("listitem").first();
  await expect(firstStep).toContainText((await first.getAttribute("aria-label"))!.slice(0, 30));

  // The main column leads with what to do; the side column holds the rest.
  const article = main.getByRole("article");
  // (The story spans the full width below, in two columns from 1024px.)
  const parts = await article.locator("section[data-section] > div > h2").allTextContents();
  expect(parts).toEqual(["What to do", "What happened", "What was involved", "Timeline", "Details"]);
  // How sure and where sit in the band under the header (the owner, 2026-12-02).
  const band = main.locator("[data-slot=glance]");
  await expect(band.getByRole("meter")).toBeVisible();
  await expect(band.getByRole("img", { name: /^Globe showing / })).toBeVisible();
  const side = await article.getByRole("complementary", { name: "About this incident" }).locator("h2").allTextContents();
  expect(side[0]).toBe("Are you affected?");
  expect(side).toContain("Read the reports 3");
  // No tabs any more: everything is on the page.
  await expect(main.getByRole("tab")).toHaveCount(0);
  // 1Password itself has not said so in any source: no tick, and the details say so plainly.
  await expect(main.getByLabel("Confirmed by the organisation")).toHaveCount(0);
  await expect(main.locator("[data-fact=confirmed] dd")).toHaveText("No statement from 1Password among the sources yet");
  await expect(main).not.toContainText(NOT_ABOUT_YOU);
});

test("the verdict carries no tinted panel: its hue is in the pill's mark only", async ({ page }) => {
  await open(page, ONEPASSWORD);
  const verdict = page.locator("[data-slot=verdict]");
  const look = await verdict.evaluate((el) => {
    const s = getComputedStyle(el);
    return { fill: s.backgroundColor, rule: s.borderTopWidth };
  });
  expect(look.fill).toBe("rgba(0, 0, 0, 0)");
  expect(look.rule).toBe("0px");
  // the pill is Home's: ink, white words, a coloured mark
  const pill = page.locator("[data-slot=verdict-pill] [data-slot=verdict-chip]");
  await expect(pill).toHaveCSS("background-color", "rgb(14, 17, 23)");
  await expect(pill).toHaveCSS("color", "rgb(255, 255, 255)");
});

test("each step says why, how long and where it comes from, with the guidance's caution", async ({ page }) => {
  await open(page, ONEPASSWORD);
  const todo = section(page, "event-do");
  const steps = todo.getByRole("list", { name: "Steps" }).getByRole("listitem");
  expect(await steps.count()).toBeGreaterThanOrEqual(1);
  const first = steps.first();
  // The time shows at once; why it helps and where it comes from sit behind one disclosure.
  await expect(first.locator(".prt-meta")).toContainText(/\S/);
  await first.getByText("Why and where from").click();
  await expect(first).toContainText("Why:");
  await expect(first.getByRole("link", { name: /^From / })).toHaveAttribute("href", /^https:\/\//);
  // Unreviewed playbooks are served outside production only, and always say they are drafts.
  // One line before the steps says who wrote them and from which guidance.
  await expect(todo.locator("[data-slot=guidance-caution]")).toContainText(/^General steps for this kind of incident from .+ guidance, not from the reports/);
  await expect(todo.locator("[data-slot=guidance-caution]")).toContainText("A draft we have not reviewed yet");
  // Nobody has ticked these: no count is shown rather than a zero.
  await expect(todo.locator("[data-slot=done-by]")).toHaveCount(0);
});

test("signed out, ticks are kept in this browser, the bar counts them, and Mark all as done ticks every step", async ({ page }) => {
  await open(page, ONEPASSWORD);
  const todo = section(page, "event-do");
  const boxes = todo.getByRole("checkbox");
  await expect(boxes.first()).toHaveAttribute("aria-checked", "false");
  await boxes.first().click();
  await expect(boxes.first()).toHaveAttribute("aria-checked", "true");
  await page.reload();
  await expect(section(page, "event-do").getByRole("checkbox").first()).toHaveAttribute("aria-checked", "true");
  await expect(section(page, "event-do")).toContainText("Kept in this browser only");

  // Saved ticks are drawn as they are on load: the bar says so without replaying anything.
  await expect(section(page, "event-do").getByRole("progressbar", { name: "Steps done on this incident" })).toHaveAttribute("aria-valuenow", "1");
  // 1Password's other step is something to keep in mind: a note, outside the count, not a box.
  await expect(section(page, "event-do").locator("[data-slot=notes]")).toContainText("Be wary of messages");
  await expect(section(page, "event-do").locator("[data-slot=tracker] .prt-title")).toHaveText("All done");
  await section(page, "event-do").getByRole("button", { name: "Untick all" }).click();
  await expect(section(page, "event-do").getByRole("checkbox").first()).toHaveAttribute("aria-checked", "false");
  await section(page, "event-do").getByRole("button", { name: "Mark all as done" }).click();
  for (const box of await section(page, "event-do").getByRole("checkbox").all()) await expect(box).toHaveAttribute("aria-checked", "true");
});

test("signed in, a tick is kept on the account and counted for everyone; reactions are counted for all to see", async ({ browser }) => {
  const first = await reader(browser);
  await signInWith(first);
  await open(first, ADOBE);
  const step = section(first, "event-do").getByRole("list", { name: "Steps" }).getByRole("listitem").first();
  // (the count shows at once; wait for the account to have kept the tick before reloading)
  const saved = first.waitForResponse((r) => new URL(r.url()).pathname === "/api/engage" && r.ok());
  await step.getByRole("checkbox").click();
  await saved;
  // the count rolls when it changes (2026-12-04); its number is read from the screen-reader text
  await expect(step.locator("[data-slot=done-by]")).toContainText("person has done this");
  await expect(step.locator("[data-slot=done-by] [data-slot=rolling-number] .sr-only")).toHaveText("1");
  const useful = first.locator("[data-slot=reactions]").getByRole("button", { name: /^Useful/ });
  const reacted = first.waitForResponse((r) => new URL(r.url()).pathname === "/api/engage" && r.ok());
  await useful.click();
  await reacted;
  await expect(useful).toHaveAttribute("aria-pressed", "true");
  await expect(useful).toHaveText(/Useful\s*1$/);

  // Remembered on the account, not in the browser.
  await first.evaluate(() => localStorage.clear());
  await first.reload();
  await expect(section(first, "event-do").getByRole("checkbox").first()).toHaveAttribute("aria-checked", "true");
  await expect(first.locator("[data-slot=reactions]").getByRole("button", { name: /^Useful/ })).toHaveAttribute("aria-pressed", "true");

  // Another reader, signed out, sees the counts but cannot react.
  const other = await reader(browser);
  await open(other, ADOBE);
  const theirs = section(other, "event-do").locator("[data-slot=done-by]").first();
  await expect(theirs).toContainText("person has done this");
  await expect(theirs.locator("[data-slot=rolling-number] .sr-only")).toHaveText("1");
  await expect(other.locator("[data-slot=reactions] [data-reaction=useful]")).toHaveText(/Useful\s*1$/);
  await expect(other.locator("[data-slot=reactions]").getByRole("button")).toHaveCount(0);
  await expect(other.locator("[data-slot=reactions]")).toContainText("Sign in to react");

  // Taking it back takes the count back.
  await first.locator("[data-slot=reactions]").getByRole("button", { name: /^Useful/ }).click();
  await expect(first.locator("[data-slot=reactions]").getByRole("button", { name: /^Useful/ })).toHaveText(/^Useful$/);
  await section(first, "event-do").getByRole("checkbox").first().click();
  await expect(section(first, "event-do").locator("[data-slot=done-by]")).toHaveCount(0);
});

test("reactions are words and line icons, never emoji, and views show once there are some", async ({ page }) => {
  await open(page, ONEPASSWORD);
  const reactions = page.locator("[data-slot=reactions]");
  await expect(reactions.locator("[data-reaction]")).toHaveText([/^Useful/, /^Not useful/, /^Thanks/, /^Surprised/, /^Angry/, /^Done/]);
  expect(await reactions.textContent()).not.toMatch(/\p{Extended_Pictographic}/u);
  // This visit was counted after the page was answered: the next one shows it.
  await page.reload();
  await expect(reactions.locator("[data-slot=views]")).toHaveText(/^[\d,]+ views?$/);
});

test("with no verdict and no guidance (research), the page still reads finished", async ({ page }) => {
  await page.goto("/t/research");
  await page.getByRole("heading", { name: OKTA }).first().getByRole("link").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(OKTA);
  await expect(page.locator("[data-slot=verdict]")).toHaveCount(0);
  await expect(section(page, "event-do")).toContainText("No source has said what to do yet");
  await expect(section(page, "event-involved")).toHaveCount(0);
  await expect(section(page, "event-timeline").getByRole("list", { name: "Timeline" })).toBeVisible();
});

test("with a source's advice, What to do quotes it as theirs before the general steps", async ({ page }) => {
  await open(page, CHROME);
  const advice = section(page, "event-do").locator("[data-slot=source-advice]");
  await expect(advice).toContainText("Synthetic action: install the latest Chrome update.");
  await expect(advice).toContainText("says to do, in its own words");
});

test("what was involved names each kind of data with the outlet that says so", async ({ page }) => {
  await open(page, ONEPASSWORD);
  const involved = section(page, "event-involved");
  const tiles = involved.getByRole("list", { name: "Data involved" }).getByRole("listitem");
  expect(await tiles.count()).toBeGreaterThan(0);
  for (const tile of await tiles.all()) await expect(tile).toContainText(/Says \S/);
});

test("on a phone, the first thing to do is in the first screen, and what to do and the story come before the side column", async ({ browser }) => {
  const page = await reader(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await open(page, ONEPASSWORD);
  const top = async (sel: string) => (await page.locator(sel).first().boundingBox())!.y;
  expect(await top("[data-slot=verdict]")).toBeLessThan(await top("[data-section=event-do]"));
  expect(await top("[data-section=event-do]")).toBeLessThan(await top("[data-section=event-reports]"));
  const first = (await page.locator("[data-slot=first-step-link]").boundingBox())!;
  expect(first.y + first.height).toBeLessThan(844);
  // how sure it is, then the picture, then What to do
  expect(await top("#event-sure-part")).toBeLessThan(await top("[data-slot=anchor-narrow]"));
  expect(await top("[data-slot=anchor-narrow]")).toBeLessThan(await top("[data-section=event-do]"));
  expect(await top("[data-section=event-timeline]")).toBeLessThan(await top("[data-section=event-reports]"));
  await expect(page.getByRole("navigation", { name: "Tab bar" })).toHaveCount(0);
  const box = (await section(page, "event-do").getByRole("checkbox").first().boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(24);
});

test("a victim is named with the source's words; with none, the page names no one and its action is the first report", async ({
  page,
}) => {
  await open(page, ONEPASSWORD);
  const affected = section(page, "event-affected");
  await expect(affected.getByRole("list", { name: "Organisations hit" })).toContainText("1Password");
  await expect(affected.locator("[data-slot=evidence]")).toContainText("BleepingComputer");

  await page.goto("/t/research");
  await page.getByRole("heading", { name: OKTA }).first().getByRole("link").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(OKTA);
  await expect(page.locator("[data-slot=status]")).toHaveText(/^No organisation is named as hit\./);
  // No one hit and nothing named to look up: no "Are you affected?" at all, rather than a part
  // that only repeats the status line.
  await expect(section(page, "event-affected")).toHaveCount(0);
  await expect(page.getByRole("list", { name: "Organisations hit" })).toHaveCount(0);
  await expect(page.locator("[data-slot=primary]")).toHaveAccessibleName("Read the first report");
});

test("signed out, Are you affected? checks this browser's watch list, never the reader's exposure", async ({ page }) => {
  await open(page, ONEPASSWORD);
  const yours = section(page, "event-affected").locator("[data-slot=yours]");
  await expect(yours).toHaveAttribute("data-yours", "no");
  await expect(yours).toContainText("1Password is not on this browser’s watch list.");
  await page.locator("[data-slot=primary]").click();
  await expect(yours).toHaveAttribute("data-yours", "yes");
  await expect(yours).toContainText("This browser watches 1Password.");
  await expect(page.getByRole("main")).not.toContainText(NOT_ABOUT_YOU);
});

test("signed in with the organisation among their services, the page says so", async ({ page }) => {
  await signInWith(page, ["1Password"]);
  await open(page, ONEPASSWORD);
  const yours = section(page, "event-affected").locator("[data-slot=yours]");
  await expect(yours).toHaveAttribute("data-yours", "yes");
  await expect(yours).toContainText("1Password is in your services.");
});

test("signed in without it, the page says it is not among their services and how to add it", async ({ page }) => {
  await signInWith(page, ["Adobe"]);
  await open(page, ONEPASSWORD);
  const yours = section(page, "event-affected").locator("[data-slot=yours]");
  await expect(yours).toHaveAttribute("data-yours", "no");
  await expect(yours).toContainText("1Password is not in your services.");
  await expect(yours.getByRole("link", { name: "Add it in My services" })).toHaveAttribute("href", "/my-services");
});

test("with no photo, the organisation's logo stands whole on its tile; with no organisation either, a motif for the kind of event", async ({
  page,
}) => {
  // The Hacker News's picture is not served in the suite: 1Password's mark takes its place.
  await open(page, ONEPASSWORD);
  const anchor = page.locator("[data-slot=anchor] [data-slot=tile]");
  await expect(anchor).toHaveAttribute("data-tile", "logo");
  await expect(anchor.getByRole("img", { name: "1Password logo" })).toBeVisible();

  // Research with no photo and no one hit: the kind of event in words, set large on the quiet
  // picture ground (no generic icon since the lead's review of 2026-12-03).
  await page.goto("/t/research");
  const card = page
    .locator("[data-slot=card]")
    .filter({ has: page.getByRole("heading", { name: OKTA }) })
    .first();
  // Okta reported it and was not hit, so the tile never wears Okta's logo or name.
  const tile = card.locator("[data-slot=tile]");
  await expect(tile).toHaveAttribute("data-tile", "motif");
  await expect(tile.locator("[data-slot=tile-name]")).toHaveText("Research");
  await expect(tile.locator("svg[data-motif]")).toHaveCount(0);
  await expect(tile).toHaveCSS("background-color", "rgb(239, 237, 233)");
  // Never an empty box: every tile on the first page carries a logo or a name.
  await page.goto("/");
  for (const t of await page.locator("[data-slot=tile]").all()) {
    expect(((await t.textContent()) ?? "").trim().length + (await t.locator("img, svg").count())).toBeGreaterThan(0);
  }
});

// The owner's review of D1 (2026-12-02): "add visuals and such too like add a score we use".
test("the evidence score is a gauge that reads out, not a control, and says it is about the reports", async ({ page }) => {
  await open(page, ONEPASSWORD);
  const gauge = page.getByRole("meter", { name: /^Evidence confidence: how sure the reports are, not how safe anyone is$/ });
  await expect(gauge).toHaveAttribute("aria-valuenow", "70");
  await expect(gauge).toHaveAttribute("aria-valuetext", /^70 of 100: Reported by 3 news outlets$/);
  await expect(page.getByRole("slider")).toHaveCount(0);
  await expect(gauge).toContainText("Evidence confidence");
});

test("the organisation's stated country is marked on a globe beside the picture, and said once", async ({ page }) => {
  await open(page, ONEPASSWORD);
  const globe = page.getByRole("img", { name: /^Globe showing .+, where 1Password is based$/ });
  await expect(globe).toBeVisible();
  await expect(page.locator("[data-slot=place]").first()).toContainText("Where 1Password is based");
  await expect(page.locator("main:visible [data-slot=header] [data-slot=kind]")).not.toContainText("Based in");
  // Research with no organisation's country: no globe, and the page still reads finished.
  await page.goto("/t/research");
  await page.getByRole("heading", { name: OKTA }).first().getByRole("link").click();
  await expect(page.locator("main [data-slot=globe]")).toHaveCount(0);
});

test("saved ticks are drawn as they are, without replaying the tracker's motion", async ({ page }) => {
  await open(page, ONEPASSWORD);
  await section(page, "event-do").getByRole("checkbox").first().click();
  await expect(section(page, "event-do").locator("[data-slot=tracker]")).toHaveAttribute("data-live", "true");
  await page.reload();
  const tracker = section(page, "event-do").locator("[data-slot=tracker]");
  await expect(tracker.getByRole("checkbox").first()).toHaveAttribute("aria-checked", "true");
  await expect(tracker).not.toHaveAttribute("data-live");
  await expect(tracker.locator("[data-fresh]")).toHaveCount(0);
});

// Round 4 regressions (2026-12-03): the gauge drawn with no ticks, and the picture-less tile
// drawn with nothing on it, when the colour tokens did not resolve. Both carry their colour with a
// fallback; these check what is painted, in light and in dark. Since the owner's colour scheme
// (2026-12-03) the lit ticks are black (white in the dark) and the tile is the quiet picture
// ground, never a colour fill.
for (const theme of ["light", "dark"] as const) {
  test(`the gauge's lit ticks stand out and a picture-less tile is the quiet picture ground (${theme})`, async ({ page }) => {
    await open(page, ONEPASSWORD);
    await page.evaluate((t) => document.documentElement.classList.replace(t === "dark" ? "light" : "dark", t), theme);
    const paint = (sel: string, prop: "stroke" | "backgroundColor") =>
      page.locator(sel).first().evaluate((e, p) => getComputedStyle(e)[p as "stroke"], prop);
    const lit = await paint(".gag-tick[data-on]", "stroke");
    const rest = await paint(".gag-tick:not([data-on])", "stroke");
    expect(lit).not.toMatch(/^(none|rgba\(0, 0, 0, 0\)|transparent)$/);
    expect(lit).not.toBe(rest);
    expect(await page.locator(".gag-tick[data-on]").count()).toBeGreaterThan(10);

    // a card with no photo on Everything: the picture ground, a plain grey with no hue
    await page.goto("/everything");
    await page.evaluate((t) => document.documentElement.classList.replace(t === "dark" ? "light" : "dark", t), theme);
    const tile = page.locator("[data-slot=tile]").first();
    const ground = await tile.evaluate((e) => getComputedStyle(e).backgroundColor);
    expect(ground).toBe(theme === "dark" ? "rgb(27, 30, 36)" : "rgb(239, 237, 233)");
  });
}

// The lead's report of 2026-12-04 (BRED on Home at 800 wide): a picture smaller than its frame,
// or of another shape, was shown small inside the frame with empty bands on every side. The
// picture at the top fills its frame: the frame takes the picture's own shape between 1.5:1 and
// 2.1:1, and a small source is enlarged and cropped from the centre. Adobe's suite picture is a
// 4x3 PNG four pixels wide: small and squarer than the frame.
test("the top picture fills its frame, never small inside empty bands", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, ADOBE);
  const img = page.locator("[data-slot=anchor] img.post-pic-img");
  await expect(img).toHaveAttribute("data-loaded", "true");
  await expect(img).toHaveAttribute("data-fit", "cover");
  const frame = (await page.locator("[data-slot=anchor] .post-pic").boundingBox())!;
  expect(frame.width / frame.height).toBeGreaterThan(1.49);
  expect(frame.width / frame.height).toBeLessThan(1.51);
  const pic = (await img.boundingBox())!;
  expect(Math.abs(pic.width - frame.width)).toBeLessThan(2);
  expect(Math.abs(pic.height - frame.height)).toBeLessThan(2);
  // no padding inside the frame
  expect(await img.evaluate((el) => getComputedStyle(el).paddingLeft)).toBe("0px");
});

// The lead's brief of 2026-12-04 (Bencho's stamp, quietly): marking every step done stamps
// "Handled" beside the count; ticks saved from an earlier visit show it without the landing.
test("every step done stamps Handled beside the count, landing only as the reader finishes", async ({ page }) => {
  await open(page, ONEPASSWORD);
  const tracker = section(page, "event-do").locator("[data-slot=tracker]");
  await expect(tracker.locator("[data-slot=handled-stamp]")).toHaveCount(0);
  await tracker.getByRole("button", { name: "Mark all as done" }).click();
  await expect(tracker.locator("[data-slot=handled-stamp]")).toBeVisible();
  await expect(tracker.locator(".prt-stamp")).not.toHaveAttribute("data-still");
  await page.reload();
  const saved = section(page, "event-do").locator("[data-slot=tracker]");
  await expect(saved.locator("[data-slot=handled-stamp]")).toBeVisible();
  await expect(saved.locator(".prt-stamp")).toHaveAttribute("data-still", "true");
});

// Copying the link draws the copy icon's check (Bencho's copy-field), and says so in words.
test("Copy link answers with the check and the word Copied", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await open(page, ONEPASSWORD);
  const button = page.locator("[data-section=event-share] [data-slot=copy-link]");
  await button.click();
  await expect(button).toHaveAttribute("data-copied", "true");
  await expect(button).toHaveText("Copied");
});

// The lead's report of 2026-12-04 (Home at about 800 wide, a six-line headline beside the lead
// picture): the picture filled its frame's width but the frame stretched to the taller text
// column, leaving an empty band under it. Home's lead and Latest pictures keep their own height.
for (const width of [768, 900, 1024, 1440]) {
  test(`Home's whole pictures are as tall as their frame, never stretched to the text beside them (${width})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    // Which story leads depends on the catalog's order (Home ranks by it), so the seeded photo may
    // be the lead, an "Also this week" story or a Latest row (picker order, 2026-12-04).
    const frames = page.locator(":is([data-slot=hero], [data-slot=story-tile], [data-slot=feed-card], [data-slot=feed-row]) a.qz-pic:has(img.post-pic-img[data-loaded])");
    await expect(frames.first()).toBeVisible();
    for (const frame of await frames.all()) {
      const box = (await frame.boundingBox())!;
      const pic = (await frame.locator("img.post-pic-img").boundingBox())!;
      expect(Math.abs(box.height - pic.height)).toBeLessThan(2);
    }
  });
}

// The lead, 2026-12-04: in an embedded browser that refuses the clipboard, Copy a plain summary
// said nothing. Refused (the clipboard never answers, the older copy fails), the page says so and
// offers the text selected, to copy by hand; allowed, the button says Copied with the check.
test("a refused copy says so and offers the text to select; an allowed one says Copied", async ({ browser }) => {
  const refused = await reader(browser);
  await refused.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: () => new Promise(() => {}) } });
    document.execCommand = () => false;
  });
  await open(refused, ONEPASSWORD);
  await refused.locator("[data-slot=copy-summary]").click();
  const box = refused.locator("[data-slot=manual-copy]");
  await expect(box).toBeVisible({ timeout: 4000 });
  await expect(box).toHaveValue(/1Password/);
  await expect(refused.locator("[data-slot=manual-copy-box]")).toContainText("Copying is blocked in this browser");
  expect(await box.evaluate((el: HTMLTextAreaElement) => el.selectionEnd - el.selectionStart)).toBeGreaterThan(20);
  // the link beside it too
  await refused.locator("[data-section=event-share] [data-slot=copy-link]").click();
  await expect(refused.locator("[data-section=event-share]")).toContainText("Copying is blocked in this browser", { timeout: 4000 });

  const allowed = await reader(browser, { permissions: ["clipboard-read", "clipboard-write"] });
  await open(allowed, ONEPASSWORD);
  const copy = allowed.locator("[data-slot=copy-summary]");
  await copy.click();
  await expect(copy).toHaveText("Copied");
  await expect(copy).toHaveAttribute("data-copied", "true");
  await expect(allowed.locator("[data-slot=manual-copy]")).toHaveCount(0);
});
