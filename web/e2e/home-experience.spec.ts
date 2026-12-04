// Browser seam: Home as Figma concept A (picked by the owner 2026-12-03): a plain top bar, the
// strip of the reader's services under it, the lead story, "Also this week" and "Latest" rows,
// each post with exactly one action. Seeded as feed.spec.ts: the real 1Password story has a
// verdict for its customers and general guidance.
import { PNG } from "./images";
import { expect, offline, test, type Page } from "./test";

offline();

const seed = (page: Page, services: string[]) =>
  page.addInitScript((list) => {
    if (!sessionStorage.getItem("seeded")) {
      sessionStorage.setItem("seeded", "1");
      localStorage.setItem("compromised:watching:v1", JSON.stringify(list));
    }
  }, services);

/** Open the picker from the top bar's button, as a reader on a wide screen does. */
const openPicker = async (page: Page) => {
  const you = page.locator("[data-slot=you-box]");
  // the page's content hydrates after the top bar; a press before then goes to the picker's own
  // page (a link), so wait until Home takes the button
  await page.waitForFunction(() => document.documentElement.dataset.picker === "home");
  await page.locator("[data-slot=services-button]").click();
  await expect(you).toBeVisible();
  return you;
};

const pick = async (page: Page, name: string) => {
  const box = page.locator("[data-slot=you-box]");
  await box.getByRole("searchbox", { name: "Find a company or app" }).fill(name);
  await box.getByRole("list", { name: "Companies and apps" }).getByRole("button", { name, exact: true }).click();
  await box.getByRole("searchbox", { name: "Find a company or app" }).fill("");
};

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
});

test("a first visit: the strip invites picking, the button opens the picker, and the strip fills in with each service's word", async ({ page }) => {
  await page.goto("/");
  const strip = page.locator("[data-slot=strip]");
  await expect(strip).toHaveAttribute("data-mode", "picker");
  await expect(strip).toContainText("Tap what you use");
  await expect(page.locator("[data-slot=services-button]")).toHaveText("Pick your services");
  await expect(page.locator("[data-slot=hero]")).toBeVisible();

  const you = await openPicker(page);
  await expect(you).toHaveAttribute("data-mode", "picker");
  await pick(page, "1Password");
  await expect(you.locator("[data-slot=next-step]")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(strip).toHaveAttribute("data-mode", "board");
  const service = strip.locator("[data-slot=strip-service]").filter({ hasText: "1Password" });
  await expect(service).toContainText(/Act now|Worth checking|Not enough known yet|Nothing new/);
  // the reader's own most pressing incident becomes the lead
  await expect(page.locator("[data-slot=hero-note]")).toContainText(/you use 1Password/i);
  await expect(page.locator("[data-slot=services-button]")).toHaveText("Your services");
  // never a statement about the reader (a step asking them to check what a company says is an
  // instruction, not that)
  await expect(page.getByRole("main")).not.toContainText(/(?<!says )you('re| are| were| may be) (safe|affected|compromised|exposed)/i);
});

test("the strip's + Add adds a service in place, and the strip never moves by itself", async ({ page }) => {
  await page.goto("/");
  const strip = page.locator("[data-slot=strip]");
  const add = strip.locator("[data-slot=strip-add]").first();
  const name = ((await add.getAttribute("aria-label")) ?? "").replace(/^Add /, "");
  await add.click();
  await expect(strip.locator("[data-slot=strip-service]").filter({ hasText: name })).toBeVisible();
  const list = strip.locator("ul");
  const before = await list.evaluate((el) => el.scrollLeft);
  await page.waitForTimeout(1500);
  expect(await list.evaluate((el) => el.scrollLeft)).toBe(before);
});

test("the lead has a real picture, never half an empty block, and on a first visit it is about customers' data", async ({ page }) => {
  // every publisher's picture answers here (the suite's mock serves only one), so this checks the
  // choice of incident, not which picture the mock happens to serve
  await page.route((url) => url.hostname !== "127.0.0.1" && url.hostname !== "localhost", (route) => route.fulfill({ status: 200, contentType: "image/png", body: PNG }));
  await page.goto("/");
  const hero = page.locator("[data-slot=hero]");
  await expect(hero).toBeVisible();
  await expect(hero.locator("img").first()).toBeVisible();
  await expect(hero.locator("h2")).toContainText(/breach|data|customer/i);
});

test("no card, tile or block on Home is filled with a colour; red is only the Act now mark", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(600);
  const filled = await page.evaluate(() => {
    const out: string[] = [];
    for (const el of Array.from(document.querySelectorAll("main *"))) {
      const box = el.getBoundingClientRect();
      if (box.width < 160 || box.height < 90) continue;
      const [r, g, b] = (getComputedStyle(el).backgroundColor.match(/\d+/g) ?? ["0", "0", "0"]).map(Number);
      const alpha = Number(getComputedStyle(el).backgroundColor.match(/[\d.]+(?=\))/)?.[0] ?? 1);
      // a colour fill has a hue: its channels differ by more than a warm grey's
      if (alpha > 0.1 && Math.max(r, g, b) - Math.min(r, g, b) > 24) out.push(`${el.tagName}.${(el as HTMLElement).dataset.slot ?? ""}`);
    }
    return out;
  });
  expect(filled).toEqual([]);
});

test("the next step is ticked in place in the services sheet, and when all are done the service is stamped handled", async ({ page }) => {
  await seed(page, ["1Password"]);
  await page.goto("/");
  const you = await openPicker(page);
  const key = you.locator("[data-slot=next-step] [data-slot=check-key]");
  await expect(key).toBeVisible();
  const total = Number((await you.getByText(/^\d+ of \d+$/).textContent())!.split(" of ")[1]);
  for (let i = 1; i <= total; i++) {
    await expect(you.getByText(`${i} of ${total}`)).toBeVisible();
    await key.click();
  }
  await expect(you).toContainText("Every step is done.");
  await expect(you.locator("[data-slot=service] [data-slot=handled-stamp]")).toHaveText("Handled");
  await page.reload();
  await expect(await openPicker(page)).toContainText("Every step is done.");
});

// every post on Home that opens an incident: the "Also this week" cards and the "Latest" rows
const POSTS = "[data-slot=story-tile], [data-slot=feed-card], [data-slot=feed-row]";

test("every post has one action; its steps open in a sheet, and finishing them stamps it", async ({ page }) => {
  await page.goto("/");
  const tiles = page.locator(POSTS);
  await expect(tiles.first()).toBeVisible();
  for (const tile of await tiles.all()) await expect(tile.locator("[data-slot=action]")).toHaveCount(1);
  await expect(page.locator("[data-slot=hero] [data-slot=action]")).toHaveCount(1);

  // no incident twice on the page, nor the lead again
  const ids = await page.locator(`:is(${POSTS}) h3 a`).evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids).not.toContain(await page.locator("[data-slot=hero] h2 a").getAttribute("href"));

  const href = await tiles.filter({ has: page.locator("[data-verb=steps]") }).first().locator("h3 a").getAttribute("href");
  const tile = tiles.filter({ has: page.locator(`h3 a[href="${href}"]`) });
  await tile.scrollIntoViewIfNeeded();
  await tile.locator("[data-slot=action]").click();
  const sheet = page.locator("[data-slot=steps-sheet]");
  await expect(sheet.locator("[data-slot=sheet-step]").first()).toBeVisible();
  const keys = sheet.locator("[data-slot=check-key]");
  for (const k of await keys.all()) if ((await k.getAttribute("aria-checked")) !== "true") await k.click();
  await expect(sheet).toContainText("Every step is done.");
  await expect(sheet.locator("[data-slot=handled-stamp]")).toHaveText("Handled");
  await page.keyboard.press("Escape");
  await expect(tile.locator("[data-slot=action]")).toHaveText("Done");
});

test("Share opens the incident's share card, which carries nothing about the reader's services", async ({ page }) => {
  await seed(page, ["1Password", "Acme Payroll"]);
  await page.goto("/");
  await page.locator("main [data-slot=share]").first().click();
  const sheet = page.locator("[data-slot=share-sheet]");
  const image = sheet.locator("[data-slot=share-card]");
  await expect(image).toHaveAttribute("src", /^\/share-card\/\d+$/);
  await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(1200);
  const response = await page.request.get((await image.getAttribute("src"))!);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("image/png");
  expect((await page.request.get("/share-card/not-a-number")).status()).toBe(404);
  expect((await page.request.get("/api/incident-steps/not-a-number")).status()).toBe(404);
});

test("a Latest row: words left, picture right, the byline and outlets, one dark action, then Useful, comments, Mark done and Share", async ({ page }) => {
  await page.goto("/");
  const feed = page.locator("[data-slot=feed]");
  const row = feed.locator(":is([data-slot=feed-card], [data-slot=feed-row])").first();
  await row.scrollIntoViewIfNeeded();
  await expect(row.locator("[data-slot=feed-source]")).not.toBeEmpty();
  await expect(row.locator("[data-slot=action]")).toHaveCount(1);
  const pic = (await row.locator("a.qz-pic").boundingBox())!;
  const head = (await row.locator("h3").boundingBox())!;
  expect(head.x + head.width).toBeLessThanOrEqual(pic.x);
  // counts are the API's own numbers; comments are a count only until they open
  await expect(row.locator("[data-reaction=useful]")).toContainText(/Useful\s*\d+/);
  await expect(row.locator("[data-slot=comments-slot]")).toHaveAttribute("aria-disabled", "true");
  const done = row.locator("[data-slot=mark-done]");
  await done.click();
  await expect(done).toHaveAttribute("aria-pressed", "true");
  await expect(row.locator("[data-slot=handled-stamp]")).toHaveText("Handled");

  // every incident on the page once: Latest repeats nothing above it
  const above = await page.locator("[data-slot=hero] h2 a, [data-slot=also] h3 a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  const below = await feed.locator("h3 a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  expect(below.filter((h) => above.includes(h))).toEqual([]);
});

test("no letter disc stands in for a logo anywhere on Home", async ({ page }) => {
  await seed(page, ["1Password", "Acme Payroll"]);
  await page.goto("/");
  await expect(page.locator("[data-slot=strip]")).toHaveAttribute("data-mode", "board");
  await expect(page.locator("main [data-avatar=lettermark], [data-slot=strip] [data-avatar=lettermark]")).toHaveCount(0);
});

test("on a phone: menu, mark, search and account in the top bar, the strip, and the menu icon opens the site's places", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator("[data-slot=services-button]")).toBeHidden();
  await expect(page.locator("[data-slot=strip]")).toBeVisible();
  await page.locator("[data-slot=menu]").click();
  await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("the Home before the prototype stays reachable while the owner compares", async ({ page }) => {
  await page.goto("/home-classic");
  await expect(page.locator("[data-slot=first-visit]")).toBeVisible();
});

test.describe("before the page's scripts run", () => {
  test("the first screen's words are readable in the server's page, even with every animation frozen at its first frame", async ({ page }) => {
    // no bundle loads, so React never hydrates: what a reader sees on a slow connection before
    // the scripts arrive (the server's own small inline scripts still place streamed sections)
    await page.route(/\/_next\/static\/chunks\/.*\.js/, (route) => route.abort());
    await page.goto("/");
    await page.locator("[data-slot=hero]").waitFor({ state: "attached" });
    await page.evaluate(() =>
      document
        .getAnimations()
        .filter((a) => a.timeline instanceof DocumentTimeline)
        .forEach((a) => {
          a.pause();
          a.currentTime = 0;
        }),
    );
    for (const selector of ["[data-slot=strip]", "[data-slot=hero] h2", "[data-slot=hero-what]", "#also-title"]) {
      const el = page.locator(selector).first();
      await expect(el).toBeVisible();
      const faded = await el.evaluate((node) => [node, ...Array.from(node.querySelectorAll("*"))].some((p) => Number(getComputedStyle(p as Element).opacity) < 1));
      expect(faded, selector).toBe(false);
    }
  });
});

test("every action on Home is a short label on one line, the whole step its accessible name; summaries are two lines at most", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  for (const action of await page.locator("main [data-slot=action]").all()) {
    const words = ((await action.textContent()) ?? "").trim().split(/\s+/).length;
    expect(words).toBeLessThanOrEqual(4);
    const lines = await action.evaluate((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight || "20")));
    expect(lines).toBeLessThanOrEqual(3); // padding included: one line of text
    expect(await action.evaluate((el) => getComputedStyle(el).whiteSpace)).toBe("nowrap");
  }
  for (const p of await page.locator("[data-slot=hero-what], [data-slot=dek], [data-slot=feed-what]").all()) {
    expect(await p.evaluate((el) => getComputedStyle(el).webkitLineClamp)).toBe("2");
    expect(((await p.textContent()) ?? "").trim()).toMatch(/[.!?…]$/);
    // whole sentences, or a cut at a word: the two-line clamp never has to cut it
    expect(await p.evaluate((el) => el.scrollHeight <= el.clientHeight + 2)).toBe(true);
  }
});

test("an action's short label comes from what its step asks, not from a product's name in it", async ({ page }) => {
  await page.goto("/");
  const lead = page.locator("[data-slot=hero] [data-slot=action]");
  const full = (await lead.getAttribute("aria-label")) ?? "";
  if (/1Password/.test(full) && !/\b(change|reset|new)\b[^.]*\bpassword/i.test(full)) await expect(lead).not.toHaveText(/Change password/);
});

// The lead's UX pass (2026-12-04): the first press of "Pick your services" did nothing until
// Home's script was ready. The button is a link to the picker's own page, so before script (or
// without it) it still goes somewhere; with script it opens Home's side sheet instead.
test("Pick your services works before Home's script: it is a link to the picker's page", async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto("/");
  // without script the streamed top bar sits beside its fallback; either is the same link
  const button = page.locator("[data-slot=services-button]").first();
  await expect(button).toHaveAttribute("href", "/services");
  await button.click();
  await expect(page).toHaveURL(/\/services$/);
  // (without script the page's streamed list is not swapped in; its title says where we are)
  await expect(page).toHaveTitle(/^What do you use\?/);
  await ctx.close();
});
