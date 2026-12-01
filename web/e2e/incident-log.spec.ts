// Browser seam for the incident log, the first page (#18): the globe, the calendar, the
// exploited-flaws chart and the incident cards, against the API and the seeded test database.
// The API's clock for places and days is fixed at LOG_NOW (playwright.config.ts). Where a test
// compares the page with the API it reads the API itself, so the page is checked against what
// the API says rather than against a copy of the page's own logic. The seeded All tab holds
// 1Password (the catalog places it in Canada), Flight Centre (not in the catalog: not placed),
// and five events about US-based organisations' products.
import { apiPort, LOG_NOW } from "./env";
import { offline, expect, test, type Page } from "./test";

offline();

test.use({ timezoneId: "Europe/London" });

const API = `http://127.0.0.1:${apiPort}`;
const api = async <T,>(path: string): Promise<T> => (await fetch(`${API}${path}`)).json();

type Ref = { id: number; name: string; published_at: string };
type PlacesBody = {
  total: number;
  unplaced: number;
  places: { country: string; name: string; count: number; incidents: Ref[] }[];
  unplaced_incidents: Ref[];
};
type DaysBody = {
  first_tracked_day: string | null;
  days: { date: string; tracked: boolean; count: number; incidents: Ref[] }[];
};

const cards = (page: Page) =>
  page.getByRole("list", { name: "Incidents" }).getByRole("article");
const globe = (page: Page) => page.getByRole("region", { name: "Where the organisations hit are based" });
const calendar = (page: Page) => page.getByRole("region", { name: "Incidents each day" });
const map = (page: Page) =>
  page.getByRole("dialog", { name: "Where the organisations hit are based" });

test("the first page is the incident log: the filters, the calendar over the feed, one quiet overview", async ({
  page,
}) => {
  await page.goto("/");

  // The tagline is the page's title (it left the masthead, #18).
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The internet’s incident log");
  const nav = page.getByRole("navigation", { name: "Primary" }).first();
  await expect(nav.getByRole("link", { name: "Incidents" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  // The first page is the feed: there is no Feed destination (#19).
  await expect(nav.getByRole("link", { name: "Feed" })).toHaveCount(0);
  // Three columns on a desktop: the filters on the left, the calendar strip above the cards in
  // the middle, the overview on the right (the globe, the chart, the companies, the sources), with
  // no frame round any part of it. The first card is in the first screen.
  const rail = page.locator("[data-slot=rail]");
  for (const name of ["Where the organisations hit are based", "Flaws attackers are using", "Companies hit most", "Sources"]) {
    await expect(rail.getByRole("region", { name })).toBeVisible();
  }
  const framed = await rail.locator("section").evaluateAll((els) =>
    els.filter((el) => parseFloat(getComputedStyle(el).borderTopWidth) > 0 || parseFloat(getComputedStyle(el).borderLeftWidth) > 0).length,
  );
  expect(framed).toBe(0);
  await expect(page.locator("[data-slot=instruments]")).not.toContainText("Recently exploited");
  const cal = (await page.locator("[data-slot=calendar-band]").boundingBox())!;
  const right = (await rail.boundingBox())!;
  const first = (await cards(page).first().boundingBox())!;
  const left = (await page.getByRole("navigation", { name: "Sift incidents" }).boundingBox())!;
  expect(cal.y + cal.height).toBeLessThan(first.y);
  expect(Math.abs(cal.x - first.x)).toBeLessThan(2);
  expect(right.x).toBeGreaterThan(first.x + first.width);
  expect(left.x + left.width).toBeLessThan(first.x);
  expect(first.y).toBeLessThan(900);
});

// The outside review the owner passed on (2026-12-01): the post leads with the specific event,
// then one line of metadata, one sentence, the evidence with each outlet as a link, an action only
// when a source gives one, then Watch, Share and Details; nothing said twice.
test("a post leads with the event's headline, then one meta line, a sentence and the evidence, each outlet a link", async ({
  page,
}) => {
  const { events } = await api<{ events: { id: number; title: string; organization_hit: boolean }[] }>(
    "/v1/events?limit=100",
  );
  await page.goto("/");
  await expect(cards(page).first()).toBeVisible();
  const titles = new Set(events.map((e) => e.title));
  const headings = await cards(page).getByRole("heading").allTextContents();
  expect(headings.length).toBeGreaterThan(0);
  for (const h of headings) expect(titles.has(h)).toBe(true);

  const event = events.find((e) => e.title === "1Password customer data stolen after employee GitHub account breach")!;
  const card = cards(page).filter({ has: page.getByRole("heading", { name: event.title }) });
  await expect(card.getByRole("heading").getByRole("link")).toHaveAttribute("href", `/events/${event.id}`);
  const meta = card.locator("[data-slot=meta]");
  await expect(meta).toContainText("1Password");
  await expect(meta).toContainText("Data breach");
  await expect(meta).toContainText("First reported");
  const evidence = card.getByRole("group", { name: "Evidence" });
  await expect(evidence).toContainText("Reported by 3 news outlets.");
  await expect(evidence.getByRole("link")).toHaveText(["BleepingComputer", "Security Affairs", "The Hacker News"]);
  await expect(evidence.getByRole("link").first()).toHaveAttribute("href", /^https:\/\/www\.bleepingcomputer\.com\//);
  await expect(evidence.getByRole("link").first()).toHaveAttribute("target", "_blank");

  // The reading order on screen: headline, meta, evidence, picture, then the post's own actions.
  const y = async (l: import("@playwright/test").Locator) => (await l.boundingBox())!.y;
  const order = [
    await y(card.getByRole("heading")),
    await y(meta),
    await y(evidence),
    await y(card.locator(".scard")),
    await y(card.getByRole("button", { name: "Watch 1Password" })),
  ];
  expect([...order].sort((a, b) => a - b)).toEqual(order);

  // Details lead to the incident's page, where the score is.
  await card.getByRole("button", { name: "Details" }).click();
  await expect(card.getByRole("link", { name: /Open the incident’s page/ })).toHaveAttribute(
    "href",
    `/events/${event.id}`,
  );
});

test("a photo and an organisation's mark look like different things; claims and releases are text posts", async ({
  page,
}) => {
  await page.goto("/");
  await expect(cards(page).first()).toBeVisible();
  const media = await cards(page).evaluateAll((articles) =>
    articles.map((a) => {
      const m = a.querySelector<HTMLElement>(".scard");
      if (!m) return { kind: "none", ratio: 0, compact: a.hasAttribute("data-compact"), reserved: false };
      const r = m.getBoundingClientRect();
      return {
        kind: m.dataset.media!,
        ratio: r.width / r.height,
        compact: a.hasAttribute("data-compact"),
        reserved: m.hasAttribute("data-reserved"),
      };
    }),
  );
  expect(media.some((m) => m.kind === "photo")).toBe(true);
  for (const m of media) {
    if (m.compact) expect(m.kind).toBe("none");
    // A photo, or the mark keeping a photo's box when the photo did not load: 3:2.
    else if (m.kind === "photo" || m.reserved) expect(Math.abs(m.ratio - 1.5)).toBeLessThan(0.02);
    // No photo at all: the mark on a short band.
    else expect(Math.abs(m.ratio - 4)).toBeLessThan(0.05);
  }
});

test("a post shows its evidence in words and no score; the score is on the incident's page", async ({ page }) => {
  await page.goto("/");
  await expect(cards(page).first()).toBeVisible();
  const scored = await cards(page).evaluateAll((articles) => articles.filter((a) => a.textContent?.includes("/100")).length);
  expect(scored).toBe(0);
  const withEvidence = await cards(page).evaluateAll(
    (articles) => articles.filter((a) => a.querySelector("[data-slot=evidence]")).length,
  );
  expect(withEvidence).toBe(await cards(page).count());
});

test("the globe counts what it places and says how many incidents are not placed", async ({
  page,
}) => {
  const places = await api<PlacesBody>("/v1/places?days=30");
  expect(places.unplaced).toBeGreaterThan(0);
  await page.goto("/");

  // One line of fact in place of the list the map already holds (2026-12-01).
  const line = globe(page).locator("[data-slot=unplaced]");
  await expect(line).toContainText(`in the last 30 days: ${places.places[0].count} incident`);
  await expect(line).toContainText(
    `${places.unplaced} ${places.unplaced === 1 ? "incident" : "incidents"} not placed: no known location.`,
  );
  await expect(globe(page).getByRole("list")).toHaveCount(0);
});

test("the globe opens into a map; choosing a place by keyboard lists its incidents", async ({
  page,
}) => {
  const places = await api<PlacesBody>("/v1/places?days=30");
  const canada = places.places.find((p) => p.country === "CA")!;
  await page.goto("/");

  const open = globe(page).getByRole("button", { name: "Open the map", exact: true });
  await open.focus();
  await page.keyboard.press("Enter");
  await expect(map(page)).toBeVisible();
  // Where the organisation is based, never where an attack came from.
  await expect(map(page)).toContainText("It never shows where an attack came from");

  const placeList = map(page).getByRole("list", { name: "Places" });
  await expect(placeList.getByRole("button")).toHaveCount(
    places.places.length + (places.unplaced > 0 ? 1 : 0),
  );
  const row = placeList.getByRole("button", { name: /Canada/ });
  await row.focus();
  await page.keyboard.press("Enter");
  await expect(row).toHaveAttribute("aria-pressed", "true");
  await expect(map(page).getByRole("heading", { name: "Incidents at organisations based in Canada" })).toBeVisible();
  for (const incident of canada.incidents) {
    await expect(map(page).getByRole("link", { name: incident.name })).toHaveAttribute(
      "href",
      `/events/${incident.id}`,
    );
  }

  // The incidents nobody can place are listed too, under their own name (all of them, once
  // "Show all" opens a long list).
  await placeList.getByRole("button", { name: /Not placed/ }).click();
  const showAll = map(page).getByRole("button", { name: /^Show all/ });
  if (await showAll.count()) await showAll.click();
  for (const incident of places.unplaced_incidents) {
    await expect(map(page).getByRole("link", { name: incident.name })).toBeVisible();
  }

  await page.keyboard.press("Escape");
  await expect(map(page)).toBeHidden();
  await expect(open).toBeFocused();
});

test("a dot on the compact globe chooses its place in place, even while it turns, and narrows the posts", async ({
  page,
}) => {
  const places = await api<PlacesBody>("/v1/places?days=30");
  await page.goto("/");
  // The globe stops turning under the pointer, so the dot is still there to press: point at
  // the centre, wait, press, and whichever place is under it is chosen.
  // Search the face for a dot: point, let the turn stop under the pointer, press.
  test.setTimeout(90_000);
  const box = (await globe(page).locator("canvas").boundingBox())!;
  const heading = page.getByRole("heading", { name: /^Incidents at organisations based in /, level: 2 });
  const steps = 9;
  search: for (let i = 1; i < steps; i++) {
    for (let j = 1; j < steps; j++) {
      const x = box.x + (box.width * i) / steps;
      const y = box.y + (box.height * j) / steps;
      // Only points on the globe's face.
      if (Math.hypot(x - (box.x + box.width / 2), y - (box.y + box.height / 2)) > box.width * 0.42) continue;
      await page.mouse.move(x, y);
      await page.waitForTimeout(250);
      await page.mouse.down();
      await page.mouse.up();
      if (await heading.count()) break search;
    }
  }
  await expect(heading).toBeVisible();
  // Only that place's incidents, as the API lists them.
  const name = (await heading.textContent())!.replace(/^Incidents at organisations based in (the )?/, "");
  const place = places.places.find((p) => p.name === name)!;
  const ids = new Set(place.incidents.map((i) => String(i.id)));
  const shown = await cards(page).evaluateAll((els) =>
    els.map((el) => el.getAttribute("aria-labelledby")?.match(/-(\d+)-/)?.[1] ?? ""),
  );
  for (const id of shown) expect(ids.has(id)).toBe(true);
  // The map stays closed: the compact globe chooses in place. A clear way back.
  await expect(map(page)).toBeHidden();
  await page.getByRole("button", { name: /show every place/ }).click();
  await expect(page.getByRole("heading", { name: "Latest incidents", level: 2 })).toBeVisible();
});

test("a place with many incidents lists them grouped by name with a count, the first few, then Show all", async ({
  page,
}) => {
  await page.goto("/preview");
  await globe(page).getByRole("button", { name: "Open the map", exact: true }).click();
  await map(page).getByRole("list", { name: "Places" }).getByRole("button", { name: /United States/ }).click();
  const grouped = map(page).getByRole("list", { name: "Incidents, grouped by name" });
  const rows = grouped.getByRole("listitem");
  // In the last 30 days: eight distinct names, four and three of them two products' flaws; six
  // shown, one row per name.
  await expect(rows).toHaveCount(6);
  await expect(rows.filter({ hasText: "Fabrikam Office security flaw" })).toHaveCount(1);
  await expect(rows.filter({ hasText: "Fabrikam Office security flaw" })).toContainText("4 of them");
  await map(page).getByRole("button", { name: "Show all 8" }).click();
  await expect(rows).toHaveCount(8);
  await expect(rows.filter({ hasText: "Fabrikam OS security flaw" })).toContainText("3 of them");
  // It scrolls inside the panel rather than growing the dialog past the screen.
  const box = (await map(page).boundingBox())!;
  expect(box.height).toBeLessThanOrEqual(page.viewportSize()!.height);
});

test("pressing a place's dot on the map's globe chooses that place", async ({ page }) => {
  await page.goto("/");
  await globe(page).getByRole("button", { name: "Open the map", exact: true }).click();
  const placeList = map(page).getByRole("list", { name: "Places" });
  // The busiest place, whichever it is in the data (the first row).
  const busiest = placeList.getByRole("button").first();
  // Choosing it turns the globe to it and holds it at the centre (from the keyboard: the
  // dialog's rows can still be settling for a pointer).
  await busiest.focus();
  await page.keyboard.press("Enter");
  await expect(busiest).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(1500);
  // Rest the pointer on the globe (which holds it still), let the place go (press its row
  // again), then press the centre, where its dot is.
  const box = (await map(page).locator("canvas").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.move(box.x + box.width / 2 + 1, box.y + box.height / 2);
  await busiest.focus();
  await page.keyboard.press("Enter");
  await expect(busiest).toHaveAttribute("aria-pressed", "false");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(busiest).toHaveAttribute("aria-pressed", "true");
});

test("the calendar counts stored incidents per day; choosing a day filters the cards", async ({
  page,
}) => {
  const { days, first_tracked_day } = await api<DaysBody>("/v1/days?days=364");
  await page.goto("/");

  // 30 days before the first check at LOG_NOW.
  expect(first_tracked_day).toBe("2026-10-29");
  await expect(calendar(page).locator("[data-slot=tracking]")).toContainText("Since 29 Oct");
  // Every day to start with.
  await expect(page.getByRole("heading", { name: "Latest incidents" })).toBeVisible();

  // The calendar year, January to December, with one tab stop: Home is 1 January (before
  // tracking began), End is 31 December (still to come), ArrowUp the day before.
  const grid = calendar(page).getByRole("group", { name: /Incidents recorded each day, this year/ });
  await grid.focus();
  await page.keyboard.press("Home");
  const status = calendar(page).locator("[aria-live=polite]").first();
  await expect(status).toHaveText(/^Thu 1 Jan: Not tracked yet$/);
  await page.keyboard.press("End");
  await expect(status).toHaveText(/^Thu 31 Dec: Still to come$/);

  const last = days.length - 1;
  const ahead = Math.round(
    (Date.UTC(2026, 11, 31) - Date.parse(`${days[last].date}T00:00:00Z`)) / 86_400_000,
  );
  const quiet = [...days.keys()].reverse().find((i) => days[i].tracked && days[i].count === 0)!;
  const busy = [...days.keys()].reverse().find((i) => days[i].count > 0)!;
  const upFromEnd = async (n: number) => {
    await page.keyboard.press("End");
    for (let i = 0; i < n; i++) await page.keyboard.press("ArrowUp");
  };
  await upFromEnd(ahead + last - quiet);
  await expect(status).toHaveText(/: No incidents recorded$/);
  // A quiet day is not choosable: Enter leaves every day showing, and opens nothing.
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Latest incidents" })).toBeVisible();
  await expect(page.getByRole("button", { name: /show every day/ })).toHaveCount(0);

  await upFromEnd(ahead + last - busy);
  const n = days[busy].count;
  await expect(status).toHaveText(new RegExp(`: ${n} ${n === 1 ? "incident" : "incidents"}$`));
  await page.keyboard.press("Enter");

  // The cards below are that day's incidents, under a heading that says so, with a way back.
  await expect(page.getByRole("heading", { name: /^Incidents on / })).toBeVisible();
  await expect
    .poll(() =>
      cards(page).evaluateAll((els) => els.map((el) => el.getAttribute("aria-labelledby")?.match(/-(\d+)-/)?.[1] ?? "")),
    )
    .toEqual(days[busy].incidents.map((i) => String(i.id)));
  const back = page.getByRole("button", { name: /show every day/ });
  await back.click();
  await expect(page.getByRole("heading", { name: "Latest incidents" })).toBeVisible();
  expect(await cards(page).count()).toBeGreaterThan(n);
});

// 2026-12-01: the six-step key, the caption and the tracking note were furniture; one line says
// since when the calendar counts and which way is busier, and a day's own label says the rest.
test("the calendar says since when it counts and which way is busier, in one line", async ({ page }) => {
  await page.goto("/");
  await expect(calendar(page).locator("[data-slot=tracking]")).toHaveText(/^Since \d{1,2} \w{3}·FewerMore$/);
  await expect(calendar(page).getByRole("list", { name: "Key" })).toHaveCount(0);
});

// The owner, 2026-12-01: standing the days up "makes the graph very short and only shows the
// month of november". Stood up, a year's 53 weeks turn into a sliver too thin to read, so the
// calendar has one behaviour: the flat year, whatever the reader does.
test("the calendar is one view, the flat year: there is no switch that changes its period", async ({
  page,
}) => {
  await page.goto("/");
  await expect(calendar(page).getByRole("button", { name: /stand|flat calendar/i })).toHaveCount(0);
  await expect(calendar(page).getByRole("group", { name: "Calendar view" })).toHaveCount(0);
});

test("the calendar has no frame and spans the centre column, flush with the cards", async ({ page }) => {
  for (const width of [1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/");
    const band = page.locator("[data-slot=calendar-band]");
    const look = await band.evaluate((el) => {
      const cs = getComputedStyle(el);
      return [cs.borderTopWidth, cs.paddingLeft, cs.backgroundColor];
    });
    expect(look).toEqual(["0px", "0px", "rgba(0, 0, 0, 0)"]);
    const grid = calendar(page).getByRole("group", { name: /Incidents recorded each day/ });
    // Once the calendar has measured its column: both edges flush with the first card's.
    const edges = async () => {
      const g = (await grid.boundingBox())!;
      const c = (await cards(page).first().boundingBox())!;
      return Math.max(Math.abs(g.x - c.x), Math.abs(g.x + g.width - (c.x + c.width)));
    };
    await expect.poll(edges).toBeLessThan(2);
  }
});

test("posts have no frame, in the log or its Research view: space and the picture set them apart", async ({
  page,
}) => {
  const framed = (article: import("@playwright/test").Locator) =>
    article.evaluate((el) => {
      // The post itself and the two wrappers around it.
      const chain = [el, el.parentElement, el.parentElement?.parentElement].filter(Boolean) as Element[];
      return chain.some((n) => {
        const cs = getComputedStyle(n);
        return parseFloat(cs.borderTopWidth) > 0 || parseFloat(cs.borderLeftWidth) > 0;
      });
    });
  await page.goto("/");
  expect(await framed(cards(page).first())).toBe(false);
  await page.goto("/?tab=research");
  expect(await framed(cards(page).first())).toBe(false);
});

test("nothing glows, blurs, pulses or loops on the page", async ({ page }) => {
  await page.goto("/");
  await expect(cards(page).first()).toBeVisible();
  // Bring every lazy picture in, so each has settled into a photo or a tile (a picture still on
  // its way shows the loading shimmer, which stops when it arrives).
  for (const card of await cards(page).all()) await card.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1200);

  const offenders = await page.evaluate(() => {
    const out: string[] = [];
    for (const el of Array.from(document.querySelectorAll("body *"))) {
      const s = getComputedStyle(el);
      if (s.textShadow !== "none") out.push(`text-shadow on ${el.tagName}`);
      if (s.filter.includes("blur") || s.filter.includes("drop-shadow"))
        out.push(`filter on ${el.tagName}`);
      if (s.animationIterationCount === "infinite" && s.animationName !== "none")
        out.push(`looping animation ${s.animationName} on ${el.tagName}`);
      // A shadow with no offset is a halo.
      for (const shadow of s.boxShadow === "none" ? [] : s.boxShadow.split(/,(?![^(]*\))/)) {
        const px = shadow.match(/-?[\d.]+px/g)?.map(parseFloat) ?? [];
        if (px.length >= 3 && px[0] === 0 && px[1] === 0 && px[2] > 0)
          out.push(`halo on ${el.tagName}`);
      }
    }
    return out;
  });
  expect(offenders).toEqual([]);
});

test("with reduced motion the globe stands still and nothing animates", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.route((url) => url.hostname !== "127.0.0.1" && url.hostname !== "localhost", (r) =>
    r.fulfill({ status: 404, body: "" }),
  );
  await page.goto("/");
  const canvas = globe(page).locator("canvas");
  await expect(canvas).toBeVisible();
  await page.waitForTimeout(500);
  const first = await canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL());
  await page.waitForTimeout(800);
  const second = await canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL());
  expect(second).toBe(first);
  const running = await page.evaluate(
    () => document.getAnimations().filter((a) => a.playState === "running").length,
  );
  expect(running).toBe(0);
  await context.close();
});

for (const [device, width, height, columns] of [
  ["phone", 390, 844, 1],
  ["tablet", 820, 1180, 1],
] as const) {
  test(`on a ${device} the calendar comes first, then incidents, and nothing scrolls sideways`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(cards(page).first()).toBeVisible();

    const scroll = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scroll).toBeLessThanOrEqual(width);
    const lefts = await cards(page).evaluateAll((a) =>
      a.slice(0, 4).map((el) => Math.round(el.getBoundingClientRect().left)),
    );
    expect(new Set(lefts).size).toBe(columns);
    // The calendar first, then the first incidents, then the globe and the chart.
    const g = (await globe(page).boundingBox())!;
    const c = (await calendar(page).boundingBox())!;
    const firstCard = (await cards(page).first().boundingBox())!;
    expect(firstCard.y).toBeGreaterThan(c.y + c.height - 1);
    expect(g.y).toBeGreaterThan(firstCard.y + firstCard.height - 1);
    // A phone reaches the first incident within about a screen.
    if (device === "phone") expect(firstCard.y).toBeLessThan(height * 1.15);
    // The map opens and fits the screen.
    await globe(page).getByRole("button", { name: "Open the map", exact: true }).click();
    const m = (await map(page).boundingBox())!;
    expect(m.x).toBeGreaterThanOrEqual(0);
    expect(m.x + m.width).toBeLessThanOrEqual(width);
  });
}

test("the sidebar's Watching shows only incidents about the organisations this reader watches", async ({
  page,
}) => {
  await page.goto("/");
  const sift = page.getByRole("navigation", { name: "Sift incidents" });
  await sift.getByRole("button", { name: "Watching" }).click();
  await expect(cards(page)).toHaveCount(0);
  await expect(page.getByText("You are not watching any organisation yet")).toBeVisible();

  await sift.getByRole("group", { name: "View" }).getByRole("button", { name: "Incidents" }).click();
  await cards(page)
    .filter({ has: page.getByRole("heading", { name: "1Password customer data stolen after employee GitHub account breach" }) })
    .getByRole("button", { name: "Watch 1Password" })
    .click();
  await sift.getByRole("button", { name: "Watching" }).click();
  await expect(cards(page).getByRole("heading")).toHaveText(["1Password customer data stolen after employee GitHub account breach"]);
});

type Listed = { events: { id: number; title: string; organization_hit: boolean }[] };

// The outside review the owner passed on (2026-12-01): one main view (Incidents, Vulnerabilities,
// Research), filters (type, date, organisation, known exploitation where it applies), a sort
// (Latest, Trending) and Watching as the personal view, all in one control style.
test("the sidebar holds a view, the filters, a sort and Watching, and nothing else", async ({ page }) => {
  await page.goto("/");
  const sift = page.getByRole("navigation", { name: "Sift incidents" });
  await expect(sift.getByRole("group", { name: "View" }).getByRole("button")).toHaveText([
    "Incidents",
    "Vulnerabilities",
    "Research",
  ]);
  await expect(sift.getByRole("group", { name: "Type" }).getByRole("button")).toHaveText([
    "Any type",
    "Breaches",
    "Ransomware",
  ]);
  await expect(sift.getByRole("group", { name: "Date" }).getByRole("button")).toHaveText([
    "Any time",
    "Past 7 days",
    "Past 30 days",
  ]);
  await expect(sift.getByRole("combobox", { name: "Organisation" })).toBeVisible();
  await expect(sift.getByRole("group", { name: "Sort" }).getByRole("button")).toHaveText(["Latest", "Trending"]);
  await expect(sift.getByRole("button", { name: "Watching" })).toBeVisible();
  // The companies and the sources are the overview's, not the sidebar's.
  await expect(sift.getByRole("region")).toHaveCount(0);
});

test("Incidents lists only incidents in which an organisation was itself hit", async ({ page }) => {
  const { events } = await api<Listed>("/v1/events?limit=100");
  const hit = new Set(events.filter((e) => e.organization_hit).map((e) => String(e.id)));
  const not = events.filter((e) => !e.organization_hit);
  expect(not.length).toBeGreaterThan(0);
  await page.goto("/");
  await expect(cards(page).first()).toBeVisible();
  const ids = await cards(page).evaluateAll((els) =>
    els.map((el) => el.getAttribute("aria-labelledby")?.match(/-(\d+)-/)?.[1] ?? ""),
  );
  expect(ids.length).toBeGreaterThan(0);
  for (const id of ids) expect(hit.has(id)).toBe(true);
});

test("a type, Vulnerabilities and known exploitation each narrow the cards to the API's own list", async ({
  page,
}) => {
  const ransomware = await api<Listed>("/v1/events?tab=ransomware&limit=100");
  const exploited = await api<Listed>("/v1/events?tab=under-attack&limit=100");
  const shownIds = () =>
    cards(page).evaluateAll((els) =>
      els.map((el) => el.getAttribute("aria-labelledby")?.match(/-(\d+)-/)?.[1] ?? ""),
    );
  await page.goto("/");
  const sift = page.getByRole("navigation", { name: "Sift incidents" });

  await sift.getByRole("group", { name: "Type" }).getByRole("button", { name: "Ransomware" }).click();
  await expect(page).toHaveURL(/\?type=ransomware$/);
  await expect(page.getByRole("heading", { name: "Ransomware", level: 2 })).toBeVisible();
  const ids = new Set(ransomware.events.map((e) => String(e.id)));
  for (const id of await shownIds()) expect(ids.has(id)).toBe(true);

  await sift.getByRole("group", { name: "View" }).getByRole("button", { name: "Vulnerabilities" }).click();
  await expect(page).toHaveURL(/\?view=vulnerabilities$/);
  const type = sift.getByRole("group", { name: "Type" }).getByRole("button");
  await expect(type).toHaveText(["Any vulnerability", "Known to be exploited"]);
  await type.filter({ hasText: "Known to be exploited" }).click();
  await expect(page).toHaveURL(/\?view=vulnerabilities&exploited=1$/);
  const known = new Set(exploited.events.map((e) => String(e.id)));
  const shown = await shownIds();
  expect(shown.length).toBe(Math.min(known.size, shown.length));
  for (const id of shown) expect(known.has(id)).toBe(true);

  // An old address still lands on its view.
  await page.goto("/?tab=ransomware");
  await expect(sift.getByRole("group", { name: "Type" }).getByRole("button", { name: "Ransomware" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.goto("/?tab=research");
  await expect(sift.getByRole("group", { name: "View" }).getByRole("button", { name: "Research" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("choosing a company the sidebar lists narrows the cards to it, and its chip shows every company again", async ({
  page,
}) => {
  const { items } = await api<{ items: { name: string; count: number }[] }>("/v1/widgets/most-reported?days=30");
  const name = items[0].name;
  await page.goto("/");
  const companies = page.getByRole("region", { name: "Companies hit most" });
  // The row whose name it is (escaped: a company's name may hold regex characters); pressed
  // from the keyboard, as the sticky sidebar may still be measuring under a pointer.
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const button = companies.getByRole("button", { name: new RegExp(`^${escaped} `) });
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: `Incidents at ${name}`, level: 2 })).toBeVisible();
  const cardsShown = page.getByRole("list", { name: /incidents/i }).getByRole("article");
  const count = await cardsShown.count();
  for (let i = 0; i < count; i++) await expect(cardsShown.nth(i)).toContainText(name);
  await page.getByRole("button", { name: /show every company/ }).click();
  await expect(page.getByRole("heading", { name: "Latest incidents", level: 2 })).toBeVisible();
});

test("Companies hit most ranks the API's counts for the chosen period, each with its mark, bar and count", async ({
  page,
}) => {
  await page.goto("/");
  const companies = page.getByRole("region", { name: "Companies hit most" });
  for (const days of [30, 7, 90]) {
    const { items } = await api<{ items: { name: string; count: number }[] }>(
      `/v1/widgets/most-reported?days=${days}`,
    );
    await companies.getByRole("button", { name: `${days} days` }).click();
    await expect(companies.getByRole("button", { name: `${days} days` })).toHaveAttribute("aria-pressed", "true");
    const list = companies.getByRole("list", { name: `Companies hit most, last ${days} days` });
    if (items.length === 0) {
      await expect(companies.getByText("No incidents in this period yet.")).toBeVisible();
      continue;
    }
    // In rank order on screen (rows keep their place in the page and slide to their rank).
    const rows = list.getByRole("button");
    await expect(rows).toHaveCount(Math.min(6, items.length));
    await expect
      .poll(async () => {
        const seen = await rows.evaluateAll((els) =>
          els
            .map((el) => {
              // What a screen reader hears: the text outside the decorative (aria-hidden) mark.
              const said = (n: Node): string =>
                n.nodeType === Node.TEXT_NODE
                  ? (n.textContent ?? "")
                  : (n as Element).getAttribute?.("aria-hidden") === "true"
                    ? ""
                    : [...n.childNodes].map(said).join("");
              return { y: el.getBoundingClientRect().top, t: said(el) };
            })
            .sort((a, b) => a.y - b.y)
            .map((r) => r.t),
        );
        return seen;
      })
      .toEqual(items.slice(0, 6).map((o) => `${o.name}${o.count} ${o.count === 1 ? "incident" : "incidents"}`));
  }
});

for (const [width, height] of [
  [1280, 720],
  [1440, 900],
  [1920, 1080],
] as const) {
  test(`at ${width}x${height} both side columns stay in view while the posts scroll`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(cards(page).first()).toBeVisible();
    const columns = [page.locator("[data-slot=sidebar]"), page.locator("[data-slot=rail]")];
    // Two places inside the feed's own length (the Incidents view holds only what is counted, so
    // the page's length follows the data).
    const end = await page.locator("section[aria-labelledby=incidents-title]").evaluate(
      (el) => el.getBoundingClientRect().bottom + window.scrollY,
    );
    const reach = Math.max(0, end - height);
    expect(reach).toBeGreaterThan(400);
    for (const y of [Math.round(reach * 0.4), Math.round(reach * 0.9)]) {
      await page.evaluate((y) => window.scrollTo(0, y), y);
      for (const column of columns) {
        await expect
          .poll(async () => {
            const b = (await column.boundingBox())!;
            // Held: a short column at the top of the window, a tall one with its bottom at the
            // window's bottom; never cut off at the bottom, never scrolled out of sight.
            const topHeld = b.y >= 0 && b.y < 40;
            const bottomHeld = b.y + b.height <= height + 1 && b.y + b.height > height - 40;
            return (topHeld || bottomHeld) && b.y + b.height <= height + 1;
          })
          .toBe(true);
      }
    }
    // Nothing in a column scrolls inside it: everything is reached by scrolling the page.
    for (const column of columns) {
      expect(await column.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
    }
  });
}

test("below 1024px the views and Watching are one row above the cards, the filters behind one button, and nothing scrolls sideways", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const row = page.getByRole("navigation", { name: "Sift incidents" });
  await expect(row).toBeVisible();
  await expect(row.getByRole("group", { name: "View" }).getByRole("button")).toHaveText([
    "Incidents",
    "Vulnerabilities",
    "Research",
  ]);
  await expect(row.getByRole("button", { name: "Watching" })).toBeVisible();
  const filters = row.getByRole("button", { name: "Filters" });
  await expect(row.getByRole("group", { name: "Date" })).toHaveCount(0);
  await filters.click();
  await expect(filters).toHaveAttribute("aria-expanded", "true");
  await expect(row.getByRole("group", { name: "Date" })).toBeVisible();
  await expect(row.getByRole("group", { name: "Sort" })).toBeVisible();
  const r = (await row.boundingBox())!;
  const first = (await cards(page).first().boundingBox())!;
  expect(r.y).toBeLessThan(first.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

// The outside review: "the right-side widgets must not interrupt the feed after the first three
// posts". On a phone the overview comes after the last post.
test("on a phone the overview follows the whole feed", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const last = (await cards(page).last().boundingBox())!;
  const overview = (await page.locator("[data-slot=rail]").boundingBox())!;
  expect(overview.y).toBeGreaterThan(last.y + last.height);
});

test("the sample preview shows the same log with its banner", async ({ page }) => {
  await page.goto("/preview");
  await expect(page.getByText("Sample data", { exact: true })).toBeVisible();
  await expect(globe(page)).toBeVisible();
  await expect(calendar(page)).toBeVisible();
  // The Incidents view: an organisation itself hit, newest first (the router flaw is a
  // vulnerability, in its own view).
  await expect(cards(page).getByRole("heading").first()).toHaveText(
    "Northwind Pharmacy says customer names and prescriptions were exposed in breach",
  );
  // The test clock is only for the API; the preview's figures are its own.
  expect(LOG_NOW).toBe("2026-11-28T12:00:00Z");
});

// What the counts count (#21), said once, under the page's line of fact (it was said three times).
test("what the counts count is said once, as the API says it", async ({ page }) => {
  const days = await api<{ rule: string }>("/v1/days?days=30");
  expect(days.rule).toMatch(/^Counts incidents in which a named organisation was itself hit/);
  await page.goto("/");
  await expect(page.locator("[data-slot=rule]")).toHaveText(days.rule);
  await expect(page.getByText(days.rule, { exact: true })).toHaveCount(1);
});
