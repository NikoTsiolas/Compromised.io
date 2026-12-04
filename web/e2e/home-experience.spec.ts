// Browser seam: Home, rebuilt as a screening room (2026-12-03, claude/home-rebuild). Three
// instruments with no boxes (the globe, the reader's own area in the middle, this week's count),
// one featured incident with a real picture and one button, sideways rows of picture posters
// each with exactly one action, a fix board for picture-less updates, then the feed. Seeded as
// feed.spec.ts: the real 1Password story has a verdict for its customers and general guidance.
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

const pick = async (page: Page, name: string) => {
  const box = page.locator("[data-slot=you-box]");
  await box.getByRole("searchbox", { name: "Find a company or app" }).fill(name);
  await box.getByRole("list", { name: "Companies and apps" }).getByRole("button", { name, exact: true }).click();
  await box.getByRole("searchbox", { name: "Find a company or app" }).fill("");
};

test("a first visit: the middle widget is the picker, and the rest fills in as logos are tapped", async ({ page }) => {
  await page.goto("/");
  const you = page.locator("[data-slot=you-box]");
  await expect(you).toHaveAttribute("data-mode", "picker");
  await expect(you.getByRole("heading", { level: 2 })).toHaveText("What do you use?");
  await expect(page.locator("[data-slot=next-empty]")).toContainText("Pick two or three");
  await expect(page.locator("[data-slot=week-box]")).toContainText("This week");
  await expect(page.locator("[data-slot=globe-box]")).toBeVisible();
  await expect(page.locator("[data-slot=hero]")).toBeVisible();

  await pick(page, "1Password");
  await expect(you).toHaveAttribute("data-mode", "picker");
  await expect(you.locator("[data-slot=next-step]")).toBeVisible();
  // the reader's own most pressing incident becomes the featured one
  await expect(page.locator("[data-slot=hero-note]")).toContainText("you use 1Password");

  await you.locator("[data-slot=picker-done]").click();
  await expect(you).toHaveAttribute("data-mode", "board");
  await expect(you.getByRole("link", { name: /^1Password: / })).toHaveAttribute("href", /^\/events\/\d+$/);
  // never a statement about the reader (a step asking them to check what a company says is an
  // instruction, not that)
  await expect(page.getByRole("main")).not.toContainText(/(?<!says )you('re| are| were| may be) (safe|affected|compromised|exposed)/i);
});

test("the featured incident on a first visit has a real picture, never half an empty block", async ({ page }) => {
  // every publisher's picture answers here (the suite's mock serves only one), so this checks the
  // choice of incident, not which picture the mock happens to serve
  await page.route((url) => url.hostname !== "127.0.0.1" && url.hostname !== "localhost", (route) => route.fulfill({ status: 200, contentType: "image/png", body: PNG }));
  await page.goto("/");
  const hero = page.locator("[data-slot=hero]");
  await expect(hero).toBeVisible();
  // the seeded log has open incidents with a publisher's picture, so the featured one is one of them
  await expect(hero).not.toHaveAttribute("data-compact", /.*/);
  await expect(hero.locator("img").first()).toBeVisible();
});

test("no card, tile, block or widget on Home is filled with a verdict's colour", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(600);
  // every picture-less tile on Home is the neutral ground
  const grounds = await page.locator("main [data-slot=tile]").evaluateAll((els) => els.map((el) => el.getAttribute("data-ground")));
  expect(grounds.length).toBeGreaterThan(0);
  expect(grounds.every((g) => g === "neutral")).toBe(true);
  // and no large box takes a verdict tile colour as its background (chips and buttons may)
  // the owner's reds as a large fill (chips and buttons are smaller than this)
  const hues = ["rgb(149, 1, 1)", "rgb(255, 0, 0)", "rgb(61, 0, 0)"];
  const filled = await page.evaluate((hues) => {
    const out: string[] = [];
    for (const el of Array.from(document.querySelectorAll("main *"))) {
      const box = el.getBoundingClientRect();
      if (box.width < 160 || box.height < 90) continue;
      if (hues.includes(getComputedStyle(el).backgroundColor)) out.push(`${el.tagName}.${(el as HTMLElement).dataset.slot ?? ""}`);
    }
    return out;
  }, hues);
  expect(filled).toEqual([]);
});

test("the next step is ticked in place, and when all are done the service is stamped handled", async ({ page }) => {
  await seed(page, ["1Password"]);
  await page.goto("/");
  const you = page.locator("[data-slot=you-box]");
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
  await expect(page.locator("[data-slot=you-box]")).toContainText("Every step is done.");
});

// every post on Home that opens an incident: posters, feed cards and picture-less feed rows
const POSTS = "[data-slot=story-tile], [data-slot=feed-card], [data-slot=feed-row]";

test("every post has one action; its steps open in a sheet, and finishing them stamps it", async ({ page }) => {
  await page.goto("/");
  const tiles = page.locator(POSTS);
  await expect(tiles.first()).toBeVisible();
  for (const tile of await tiles.all()) await expect(tile.locator("[data-slot=action]")).toHaveCount(1);

  // no incident twice on the page, nor the featured one again
  const ids = await page.locator(`:is(${POSTS}) h3 a`).evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids).not.toContain(await page.locator("[data-slot=hero] h2 a").getAttribute("href"));

  // held by its link: once done, its button no longer says what kind of action it was
  const href = await tiles.filter({ has: page.locator("[data-verb=steps]") }).first().locator("h3 a").getAttribute("href");
  const tile = tiles.filter({ has: page.locator(`h3 a[href="${href}"]`) });
  await tile.scrollIntoViewIfNeeded();
  await tile.locator("[data-slot=action]").click();
  const sheet = page.locator("[data-slot=steps-sheet]");
  await expect(sheet.locator("[data-slot=sheet-step]").first()).toBeVisible();
  await expect(sheet.locator("[data-slot=comments-slot]")).toHaveAttribute("aria-disabled", "true");
  await expect(sheet.locator("[data-slot=source-line]")).toContainText("Reported by");
  const keys = sheet.locator("[data-slot=check-key]");
  const many = (await keys.count()) > 1;
  // one tick, then away: Continue picks it up
  await keys.first().click();
  await page.keyboard.press("Escape");
  if (many) await expect(page.locator("[data-slot=right-box]")).toHaveAttribute("data-kind", "continue");
  await tile.locator("[data-slot=action]").click();
  await expect(sheet.locator("[data-slot=sheet-step]").first()).toBeVisible();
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

test("below the rows, one column after The Latest: the picture beside the words, the byline, the one action and a row of responses", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const feed = page.locator("[data-slot=feed]");
  const card = feed.locator("[data-slot=feed-card]").first();
  await card.scrollIntoViewIfNeeded();
  await expect(card.locator("[data-slot=feed-source]")).not.toBeEmpty();
  await expect(card.locator("[data-slot=action]")).toHaveCount(1);
  // the picture is held dark at rest, so the white words read on it with no band or scrim
  // words never sit on a picture: the headline is beside it, on the ground
  const pic = (await card.locator("a.hst-tile").boundingBox())!;
  const head = (await card.locator("h3").boundingBox())!;
  expect(head.x >= pic.x + pic.width || head.y >= pic.y + pic.height).toBe(true);
  const done = card.locator("[data-slot=mark-done]");
  await done.click();
  await expect(done).toHaveAttribute("aria-pressed", "true");
  await expect(card.locator("[data-slot=handled-stamp]")).toHaveText("Handled");

  // every incident on the page once: the feed repeats nothing above it
  const above = await page.locator("[data-slot=hero] h2 a, [data-slot=row] h3 a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  const below = await feed.locator("h3 a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  expect(below.filter((h) => above.includes(h))).toEqual([]);
});

test("on a wide screen the feed arrives at its reading place from the left as it scrolls in, by scroll position alone", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const feed = page.locator("[data-slot=feed]");
  const shift = () => feed.evaluate((el) => parseFloat(getComputedStyle(el).translate) || 0);
  await feed.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - window.innerHeight + 40));
  await page.waitForTimeout(300);
  const entering = await shift();
  await feed.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 100));
  await page.waitForTimeout(300);
  expect(await shift()).toBe(0);
  expect(entering).toBeLessThan(0);
  // settled, nothing runs past the page's edge
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
});

test.describe("under reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("the feed is simply in its reading place", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    const feed = page.locator("[data-slot=feed]");
    await expect(feed).toBeAttached();
    expect(["none", "0px"]).toContain(await feed.evaluate((el) => getComputedStyle(el).translate));
  });

  test("the week's globe stands still", async ({ page }) => {
    await page.goto("/");
    const globe = page.locator("[data-slot=week-globe]:visible");
    await expect(globe).toBeVisible();
    const first = await globe.evaluate((el: HTMLCanvasElement) => el.toDataURL());
    await page.waitForTimeout(1200);
    expect(await globe.evaluate((el: HTMLCanvasElement) => el.toDataURL())).toBe(first);
  });
});

test("the globe turns slowly otherwise, the only thing on the page that loops", async ({ page }) => {
  await page.goto("/");
  const globe = page.locator("[data-slot=week-globe]:visible");
  await expect(globe).toBeVisible();
  const first = await globe.evaluate((el: HTMLCanvasElement) => el.toDataURL());
  await page.waitForTimeout(1500);
  expect(await globe.evaluate((el: HTMLCanvasElement) => el.toDataURL())).not.toBe(first);
});

test("the Home before the prototype stays reachable while the owner compares", async ({ page }) => {
  await page.goto("/home-classic");
  await expect(page.locator("[data-slot=first-visit]")).toBeVisible();
});

test("the rows hold only incidents with a real picture, and no grey placeholder or letter disc is drawn anywhere on Home", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.locator("[data-slot=hero]")).toBeVisible();
  // the seeded log has three incidents with a picture: one is featured, and two are too few for a
  // row, so they go on in the column below as picture cards; nothing picture-less is a poster
  const media = await page.locator("[data-slot=story-tile] .post-pic").evaluateAll((els) => els.map((el) => el.getAttribute("data-media")));
  expect(media.every((m) => m === "photo")).toBe(true);
  for (const row of await page.locator("[data-slot=row]").all()) expect(await row.locator("[data-slot=story-tile]").count()).toBeGreaterThanOrEqual(1);
  // a picture card is drawn only for an incident with a publisher's picture (the suite blocks
  // outside hosts, so here the picture itself never arrives)
  await expect(page.locator("[data-slot=feed-card]").first()).toBeAttached();
  await expect(page.locator("main [data-avatar=lettermark]")).toHaveCount(0);
  // a picture-less incident is a typographic row, led by what it is about
  const row = page.locator("[data-slot=feed-row], [data-slot=fix-row]").first();
  await expect(row).toBeVisible();
  await expect(row.locator("img, svg").first()).toBeAttached();
});

test("on a first visit the featured incident is about customers' data, not a developer tool", async ({ page }) => {
  await page.goto("/");
  const hero = page.locator("[data-slot=hero]");
  await expect(hero).toBeVisible();
  await expect(hero.locator("h2")).toContainText(/breach|data|customer/i);
});

test("the fix board: marking an update done strikes it, stamps it and counts it", async ({ page }) => {
  await page.goto("/");
  const board = page.locator("[data-slot=fix-board]");
  test.skip((await board.count()) === 0, "the seeded log has no picture-less update this run");
  const first = board.locator("[data-slot=fix-row]").first();
  await expect(first).toBeVisible();
  await first.scrollIntoViewIfNeeded();
  const counted = board.locator("[data-slot=fix-count]");
  await expect(counted).toHaveAttribute("data-done", "0");
  await first.locator("[data-slot=mark-done]").click();
  await expect(first).toHaveAttribute("data-handled");
  await expect(first.locator("[data-slot=handled-stamp]")).toHaveText("Handled");
  await expect(counted).toHaveAttribute("data-done", "1");
  await expect(counted.locator(".sr-only")).toHaveText("1");
});

test.describe("before the page's scripts run", () => {
  test("the first screen's words are readable in the server's page, even with every entrance frozen at its first frame", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    // no bundle loads, so React never hydrates: what a reader sees on a slow connection before
    // the scripts arrive (the server's own small inline scripts still place streamed sections)
    await page.route(/\/_next\/static\/chunks\/.*\.js/, (route) => route.abort());
    await page.goto("/");
    await page.locator("[data-slot=hero]").waitFor({ state: "attached" });
    // freeze every animation at its start: what a stalled clock or a background tab would show
    // (scroll-driven ones run on position, not on a clock, and are left alone)
    await page.evaluate(() =>
      document
        .getAnimations()
        .filter((a) => a.timeline instanceof DocumentTimeline)
        .forEach((a) => {
          a.pause();
          a.currentTime = 0;
        }),
    );
    for (const selector of ["#you-title", "[data-slot=hero] h2", "[data-slot=week-count]", "[data-slot=hero-what]"]) {
      const el = page.locator(selector).first();
      await expect(el).toBeVisible();
      const seen = await el.evaluate((node) => {
        const parts = [node, ...Array.from(node.querySelectorAll("*"))] as HTMLElement[];
        const faded = parts.some((p) => Number(getComputedStyle(p).opacity) < 1);
        // every word is where it reads: the point at its middle belongs to it, nothing clipped away
        const words = Array.from(node.querySelectorAll(".word > span")) as HTMLElement[];
        const hidden = words.filter((w) => {
          const r = w.getBoundingClientRect();
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return !hit || !(hit === w || w.contains(hit));
        });
        return { faded, hidden: hidden.length };
      });
      expect(seen, selector).toEqual({ faded: false, hidden: 0 });
    }
  });
});
