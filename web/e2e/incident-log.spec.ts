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
const globe = (page: Page) => page.getByRole("region", { name: "The incident map" });
const calendar = (page: Page) => page.getByRole("region", { name: "Incidents each day" });
const map = (page: Page) =>
  page.getByRole("dialog", { name: "The incident map" });

test("the first page is the incident log: three instruments, each said in one sentence, then cards", async ({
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
  for (const name of ["The incident map", "Incidents each day", "Flaws attackers are using"]) {
    const region = page.getByRole("region", { name });
    await expect(region).toBeVisible();
    // One plain sentence (or two) under the title, before the instrument.
    await expect(region.locator("p").first()).toHaveText(/\w.+\./);
  }
  // Three columns on a desktop: the sidebar that sifts (with the companies hit most and the
  // sources) on the left, the calendar strip above the cards in the middle, the globe and the
  // chart on the right. The first card is in the first screen.
  const cal = (await page.locator("[data-slot=calendar-band]").boundingBox())!;
  const rail = (await globe(page).boundingBox())!;
  const first = (await cards(page).first().boundingBox())!;
  const sidebar = page.getByRole("navigation", { name: "Sift incidents" });
  const left = (await sidebar.boundingBox())!;
  await expect(sidebar.getByRole("region", { name: "Companies hit most" })).toBeVisible();
  await expect(sidebar.getByRole("region", { name: "Sources" })).toBeVisible();
  expect(cal.y + cal.height).toBeLessThan(first.y);
  expect(Math.abs(cal.x - first.x)).toBeLessThan(2);
  expect(rail.x).toBeGreaterThan(first.x + first.width);
  expect(left.x + left.width).toBeLessThan(first.x);
  expect(first.y).toBeLessThan(900);
  // No publisher headline leads anywhere on the page.
  await expect(page.getByRole("heading", { name: /1Password customer data stolen/ })).toHaveCount(0);
});

test("cards are named for the incident and link to its page; headlines sit in its reports", async ({
  page,
}) => {
  const { events } = await api<{ events: { id: number; name: string; title: string }[] }>(
    "/v1/events?limit=24",
  );
  await page.goto("/");

  await expect(cards(page).getByRole("heading")).toHaveText(events.map((e) => e.name));
  await expect(cards(page).getByRole("heading", { name: "1Password data breach" })).toBeVisible();

  const card = cards(page).filter({ hasText: "1Password data breach" });
  const event = events.find((e) => e.name === "1Password data breach")!;
  await expect(card.getByRole("link", { name: "1Password data breach" })).toHaveAttribute(
    "href",
    `/events/${event.id}`,
  );
  // Three outlets reported it: the card steps through their reports, the earliest first, each
  // headline linking to its publisher (#19).
  const headline = card.getByRole("link", { name: event.title });
  await expect(headline).toBeVisible();
  await expect(headline).toHaveAttribute("target", "_blank");
  await expect(headline).toHaveAttribute("href", /^https:\/\/www\.bleepingcomputer\.com\//);
  await expect(card.getByText("1 of 3", { exact: true })).toBeVisible();
  // The technical details, from the corner, lead to the event page too.
  await card.locator(".scard").hover();
  await card.getByRole("button", { name: "Details" }).click();
  await expect(card.getByRole("link", { name: "Open the event page" })).toHaveAttribute(
    "href",
    `/events/${event.id}`,
  );
  await expect(card.getByRole("button", { name: "Watch 1Password" })).toBeVisible();
});

test("every card has a picture or a tile of exactly the same size", async ({ page }) => {
  await page.goto("/");
  await expect(cards(page).first()).toBeVisible();

  const boxes = await cards(page).evaluateAll((articles) =>
    articles.map((a) => {
      const media = a.querySelector(".scard") ?? a.firstElementChild!;
      const r = media.getBoundingClientRect();
      return [r.width, r.height];
    }),
  );
  expect(boxes.length).toBeGreaterThan(3);
  // Equal within a pixel: three columns of a fractional width round apart by at most one.
  for (const [w, h] of boxes) {
    expect(Math.abs(w - boxes[0][0])).toBeLessThanOrEqual(1);
    expect(Math.abs(h - boxes[0][1])).toBeLessThanOrEqual(1);
  }
  // Some are publisher photos, some are tiles (the seeded Adobe item has a photo that loads).
  await expect(cards(page).locator("img").first()).toBeAttached();
});

test("a card never shows a score without its label and its sources", async ({ page }) => {
  await page.goto("/");
  await expect(cards(page).first()).toBeVisible();

  const scores = cards(page).getByLabel(/^Confidence score \d+ out of 100$/);
  const count = await scores.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i++) {
    const trust = scores.nth(i).locator("xpath=ancestor::*[@data-slot='trust'][1]");
    await expect(trust).toContainText(/(Confirmed|Reported|Claimed|Flaw confirmed|Disputed)/);
    await expect(trust).toContainText("Sources:");
  }
  // And no "/100" anywhere on a card outside a trust line.
  const loose = await cards(page).evaluateAll(
    (articles) =>
      articles.filter((a) => {
        const copy = a.cloneNode(true) as HTMLElement;
        copy.querySelectorAll("[data-slot=trust]").forEach((t) => t.remove());
        return copy.textContent?.includes("/100");
      }).length,
  );
  expect(loose).toBe(0);
});

test("the globe counts what it places and says how many incidents are not placed", async ({
  page,
}) => {
  const places = await api<PlacesBody>("/v1/places?days=30");
  expect(places.unplaced).toBeGreaterThan(0);
  await page.goto("/");

  const top = globe(page).getByRole("list", { name: "Most incidents" }).getByRole("button");
  await expect(top.first()).toContainText(places.places[0].name);
  await expect(top.first()).toContainText(`${places.places[0].count} incident`);
  await expect(globe(page).locator("[data-slot=unplaced]")).toHaveText(
    `${places.unplaced} ${places.unplaced === 1 ? "incident" : "incidents"} not placed: no known location.`,
  );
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
  await expect(map(page)).toContainText("No source says where an attack came from on the network");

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

test("the compact globe chooses a place in place and narrows the posts to it, by keyboard too", async ({
  page,
}) => {
  const places = await api<PlacesBody>("/v1/places?days=30");
  const busiest = places.places[0];
  await page.goto("/");
  const row = globe(page).getByRole("list", { name: "Most incidents" }).getByRole("button").first();
  await row.focus();
  await page.keyboard.press("Enter");
  await expect(row).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("heading", { name: `Incidents at organisations based in ${busiest.name === "United States" ? "the United States" : busiest.name}`, level: 2 }),
  ).toBeVisible();
  // Only that place's incidents, as the API lists them.
  const names = busiest.incidents.map((i) => i.name);
  const shown = page.getByRole("list", { name: /incidents/i }).getByRole("article").getByRole("heading");
  await expect(shown.first()).toBeVisible();
  for (const h of await shown.allTextContents()) expect(names).toContain(h);
  // The map stays closed: the compact globe chooses in place.
  await expect(map(page)).toBeHidden();
  // A clear way back.
  await page.getByRole("button", { name: /show every place/ }).click();
  await expect(page.getByRole("heading", { name: "Latest incidents", level: 2 })).toBeVisible();
  await expect(row).toHaveAttribute("aria-pressed", "false");
});

test("a dot on the compact globe can be caught while it turns: the turn waits under the pointer", async ({
  page,
}) => {
  const places = await api<PlacesBody>("/v1/places?days=30");
  await page.goto("/");
  const row = globe(page).getByRole("list", { name: "Most incidents" }).getByRole("button").first();
  // Turn the busiest place to the front, let it go, then point at the centre at once: the globe
  // stops turning under the pointer, so the dot is still there to press.
  await row.focus();
  await page.keyboard.press("Enter");
  await expect(row).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(1500);
  await page.keyboard.press("Enter");
  await expect(row).toHaveAttribute("aria-pressed", "false");
  // The canvas never stops drawing, so press it by its coordinates rather than wait for it to
  // be "stable".
  const box = (await globe(page).locator("canvas").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(800);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(row).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("heading", { name: `Incidents at organisations based in ${places.places[0].name === "United States" ? "the United States" : places.places[0].name}`, level: 2 }),
  ).toBeVisible();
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

// 2026-12-01, the owner: "blue dots on the map locations affected. and red locations as to where
// there are hackers from". Red rings are attacker links: a country a government has linked a
// named group to (the API's origins). /preview carries sample links (China: Salt Typhoon, two
// reports; Russia: APT29, one); the seeded API's reports name no attributed group.
test("a key says what the blue dots and the red rings mean, in both themes", async ({ browser }) => {
  for (const colorScheme of ["light", "dark"] as const) {
    const context = await browser.newContext({ colorScheme });
    const page = await context.newPage();
    await page.goto("/preview");
    const key = globe(page).getByRole("list", { name: "Key" });
    await expect(key.locator("[data-slot=key-hit]")).toContainText(
      "Blue dot: where organisations hit in the last 30 days are based.",
    );
    await expect(key.locator("[data-slot=key-origin]")).toContainText(
      "Red ring: a country a government has linked a named attacker group to.",
    );
    // The swatches wear the globe's own two colours, which differ from each other.
    const colours = await key.locator("[data-slot] > span[aria-hidden]").evaluateAll((els) =>
      els.map((el) => {
        const cs = getComputedStyle(el);
        return { fill: cs.backgroundColor, ring: cs.borderTopColor, radius: cs.borderTopLeftRadius };
      }),
    );
    const want = await page.evaluate(() => {
      const probe = document.createElement("i");
      document.body.append(probe);
      probe.style.color = "var(--c-globe-hit)";
      const hit = getComputedStyle(probe).color;
      probe.style.color = "var(--c-globe-origin)";
      const origin = getComputedStyle(probe).color;
      probe.remove();
      return { hit, origin };
    });
    expect(colours[0].fill).toBe(want.hit);
    expect(colours[1].ring).toBe(want.origin);
    expect(want.hit).not.toBe(want.origin);
    await context.close();
  }
});

test("attacker links list their groups and who linked them, apart from the places", async ({ page }) => {
  await page.goto("/preview");
  // The compact globe lists the busiest link; pressing it opens the map at it.
  const link = globe(page).getByRole("list", { name: "Attacker links" }).getByRole("button").first();
  await expect(link).toContainText("China: Salt Typhoon");
  await expect(link).toContainText("2 reports");
  // (From the keyboard: the rail can still be settling for a pointer.)
  await link.focus();
  await page.keyboard.press("Enter");
  await expect(map(page)).toBeVisible();
  await expect(
    map(page).getByRole("heading", { name: "Reports naming a group linked to China" }),
  ).toBeVisible();
  await expect(map(page).locator("[data-slot=attributed-by]")).toHaveText(
    "Salt Typhoon, linked by the US government and its allies (2024).",
  );
  const links = map(page).getByRole("list", { name: "Attacker links" });
  await expect(links.getByRole("button", { name: /China/ })).toHaveAttribute("aria-pressed", "true");
  // A group no government has linked to a country is counted, never placed.
  await links.getByRole("button", { name: /A group with no known country/ }).click();
  await expect(
    map(page).getByRole("heading", {
      name: "Reports naming a group no government has linked to a country",
    }),
  ).toBeVisible();
  // Attacker links are never counted among the places.
  await expect(map(page).getByRole("list", { name: "Places" })).not.toContainText("China");
  await expect(map(page).locator("[data-slot=origin-rule]")).toContainText(
    "criminal groups are never given a country",
  );
});

test("with no attributed group named, the key and the map say so", async ({ page }) => {
  const places = await api<{ origins: unknown[]; origin_rule: string }>("/v1/places?days=30");
  expect(places.origins).toEqual([]);
  await page.goto("/");
  await expect(globe(page).locator("[data-slot=key-origin]")).toContainText(
    "None named in the last 30 days.",
  );
  await expect(globe(page).getByRole("list", { name: "Attacker links" })).toHaveCount(0);
  await globe(page).getByRole("button", { name: "Open the map", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(map(page)).toContainText(
    "No report in this period names a group a government has linked to a country.",
  );
  await expect(map(page).locator("[data-slot=origin-rule]")).toHaveText(places.origin_rule);
});

// 2026-12-01, the owner: "if i touch and drag the map on the home screen ... when i let go it
// never resumes rotating".
/** Rests the mouse on the compact globe at `x` (a share of its width) across its middle, by the
 * canvas itself (scrolled into view and measured as the pointer arrives, so a late layout shift
 * cannot make the press miss), and returns where the canvas is. */
const pointAt = async (page: Page, x: number) => {
  const canvas = globe(page).locator("canvas");
  await canvas.scrollIntoViewIfNeeded();
  const size = (await canvas.boundingBox())!;
  await canvas.hover({ position: { x: size.width * x, y: size.height / 2 }, force: true });
  const box = (await canvas.boundingBox())!;
  return { box, y: box.y + box.height / 2 };
};
/** Presses the compact globe at `from` and drags across to `to` (shares of its width), holding
 * on: tried again if the press landed while the rail was still settling and the globe did not
 * take it. Returns where the canvas is. */
const dragAcross = async (page: Page, from: number, to: number) => {
  const canvas = globe(page).locator("canvas");
  let at = { box: { x: 0, y: 0, width: 0, height: 0 }, y: 0 };
  await expect(async () => {
    at = await pointAt(page, from);
    await page.mouse.down();
    await page.mouse.move(at.box.x + at.box.width * to, at.y, { steps: 8 });
    try {
      await expect(canvas).toHaveAttribute("data-motion", "dragging", { timeout: 500 });
    } catch (e) {
      await page.mouse.up();
      throw e;
    }
  }).toPass({ timeout: 15_000 });
  return at;
};
const frame = (page: Page) =>
  globe(page).locator("canvas").evaluate((c: HTMLCanvasElement) => c.toDataURL());

test("after a drag the compact globe turns again on release, the mouse still resting on it", async ({
  page,
}) => {
  await page.goto("/");
  // The globe is drawing (its loop starts once it is on screen).
  await expect(globe(page).locator("canvas")).toHaveAttribute("data-motion", "turning");
  const { box, y } = await dragAcross(page, 0.3, 0.6);
  await page.mouse.up();
  // A hand moves a little after letting go; the pointer stays on the globe throughout. (The
  // turn used to hold from that move on, for as long as the pointer stayed.)
  await page.mouse.move(box.x + box.width * 0.62, y + 4, { steps: 3 });
  const canvas = globe(page).locator("canvas");
  await expect(canvas).toHaveAttribute("data-motion", "turning");
  // And it is drawn turning: two frames apart differ.
  await page.waitForTimeout(1500);
  const a = await frame(page);
  await page.waitForTimeout(700);
  expect(await frame(page)).not.toBe(a);
  await expect(canvas).toHaveAttribute("data-motion", "turning");
  // Resting the mouse on it without a drag still holds it, once the pointer has left and
  // come back (so a dot can be caught).
  await page.mouse.move(box.x - 40, y);
  await page.mouse.move(box.x + box.width / 2, y, { steps: 3 });
  await expect(canvas).toHaveAttribute("data-motion", "held");
});

test("a touch drag never holds the compact globe: it turns again when the finger lifts", async ({
  page,
}) => {
  await page.goto("/");
  const canvas = globe(page).locator("canvas");
  await expect(canvas).toHaveAttribute("data-motion", "turning");
  // A finger: pointer events of type "touch", which have no resting pointer and, with the
  // canvas holding the capture, no leave to rely on.
  await canvas.evaluate((el: HTMLCanvasElement) => {
    const r = el.getBoundingClientRect();
    const y = r.top + r.height / 2;
    const at = (type: string, x: number) =>
      el.dispatchEvent(
        new PointerEvent(type, { pointerType: "touch", pointerId: 7, clientX: x, clientY: y, bubbles: true }),
      );
    at("pointerdown", r.left + r.width * 0.3);
    for (let k = 1; k <= 6; k++) at("pointermove", r.left + r.width * (0.3 + k * 0.05));
    at("pointerup", r.left + r.width * 0.6);
  });
  await expect(canvas).toHaveAttribute("data-motion", "turning");
});

test("with reduced motion a dragged globe stays where it was let go", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("/");
  await expect(globe(page).locator("canvas")).toHaveAttribute("data-motion", "still");
  const { box, y } = await dragAcross(page, 0.3, 0.7);
  await page.mouse.up();
  await page.mouse.move(box.x - 40, y);
  await expect(globe(page).locator("canvas")).toHaveAttribute("data-motion", "still");
  await page.waitForTimeout(400);
  const a = await frame(page);
  await page.waitForTimeout(800);
  expect(await frame(page)).toBe(a);
  await context.close();
});

test("Open the map and the map's periods are plain text, not pills", async ({ page }) => {
  await page.goto("/");
  const open = globe(page).getByRole("button", { name: "Open the map", exact: true });
  const look = (el: Element) => {
    const cs = getComputedStyle(el);
    return {
      radius: cs.borderTopLeftRadius,
      border: cs.borderTopWidth,
      ground: cs.backgroundColor,
      underline: cs.textDecorationLine,
    };
  };
  expect(await open.evaluate(look)).toEqual({
    radius: "0px",
    border: "0px",
    ground: "rgba(0, 0, 0, 0)",
    underline: "underline",
  });
  await open.focus();
  await page.keyboard.press("Enter");
  const periods = map(page).getByRole("group", { name: "Period" }).getByRole("button");
  await expect(periods).toHaveCount(3);
  // With the key above it, the map's globe still fits a 720px-high screen, whole.
  await expect(async () => {
    const g = (await map(page).locator("canvas").boundingBox())!;
    const d = (await map(page).boundingBox())!;
    expect(g.y + g.height).toBeLessThanOrEqual(Math.min(d.y + d.height, page.viewportSize()!.height));
  }).toPass();
  for (const p of await periods.all()) {
    const l = await p.evaluate(look);
    expect([l.radius, l.border, l.ground]).toEqual(["0px", "0px", "rgba(0, 0, 0, 0)"]);
  }
  const chosen = periods.filter({ hasText: "30 days" });
  await expect(chosen).toHaveAttribute("aria-pressed", "true");
  expect((await chosen.evaluate(look)).underline).toBe("underline");
  await periods.filter({ hasText: "7 days" }).click();
  await expect(periods.filter({ hasText: "7 days" })).toHaveAttribute("aria-pressed", "true");
});

test("the calendar counts stored incidents per day; choosing a day filters the cards", async ({
  page,
}) => {
  const { days, first_tracked_day } = await api<DaysBody>("/v1/days?days=364");
  await page.goto("/");

  // 30 days before the first check at LOG_NOW.
  expect(first_tracked_day).toBe("2026-10-29");
  await expect(calendar(page).locator("[data-slot=tracking]")).toContainText(
    "Tracking began 29 Oct 2026",
  );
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
  await expect(cards(page).getByRole("heading")).toHaveText(days[busy].incidents.map((i) => i.name));
  const back = page.getByRole("button", { name: /show every day/ });
  await back.click();
  await expect(page.getByRole("heading", { name: "Latest incidents" })).toBeVisible();
  expect(await cards(page).count()).toBeGreaterThan(n);
});

test("the calendar's key tells days with no data from days with nothing recorded, and it stands up", async ({
  page,
}) => {
  await page.goto("/");
  const key = calendar(page).getByRole("list", { name: "Key" });
  await expect(key.getByRole("listitem")).toHaveText(["No data", "None", "1", "2", "3", "4+"]);

  const stand = calendar(page).getByRole("button", { name: "Stand the days up as bars" });
  await stand.click();
  await expect(stand).toHaveAttribute("aria-pressed", "true");
  await calendar(page).getByRole("button", { name: "Flat calendar" }).click();
  await expect(stand).toHaveAttribute("aria-pressed", "false");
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

  await sift.getByRole("button", { name: "All incidents" }).click();
  await cards(page)
    .filter({ hasText: "1Password data breach" })
    .getByRole("button", { name: "Watch 1Password" })
    .click();
  await sift.getByRole("button", { name: "Watching" }).click();
  await expect(cards(page).getByRole("heading")).toHaveText(["1Password data breach"]);
});

test("the sidebar narrows the cards to one kind of incident, by the API's own tabs", async ({ page }) => {
  const { events } = await api<{ events: { name: string }[] }>("/v1/events?tab=ransomware&limit=100");
  await page.goto("/");
  const sift = page.getByRole("navigation", { name: "Sift incidents" });
  await sift.getByRole("button", { name: "Ransomware" }).click();
  await expect(sift.getByRole("button", { name: "Ransomware" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: "Ransomware", level: 2 })).toBeVisible();
  const names = events.map((e) => e.name);
  const shown = page.getByRole("list", { name: /incidents/i }).getByRole("article").getByRole("heading");
  if (names.length === 0) {
    await expect(shown).toHaveCount(0);
  } else {
    await expect(shown.first()).toBeVisible();
    for (const h of await shown.allTextContents()) expect(names).toContain(h);
  }
  // Research and Trending are lists of their own, shown in place (the Feed went in #19).
  await sift.getByRole("button", { name: "Research" }).click();
  await expect(sift.getByRole("button", { name: "Research" })).toHaveAttribute("aria-pressed", "true");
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
    for (const y of [1200, 3000]) {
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

test("below 1024px the kinds are one row above the cards, and nothing scrolls sideways", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const row = page.getByRole("group", { name: "Sift incidents" });
  await expect(row).toBeVisible();
  await expect(row.getByRole("button")).toHaveText([
    "All",
    "Breaches",
    "Ransomware",
    "Under attack",
    "Update now",
    "Research",
    "Trending",
    "Watching",
  ]);
  const r = (await row.boundingBox())!;
  const first = (await cards(page).first().boundingBox())!;
  expect(r.y).toBeLessThan(first.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("the sample preview shows the same log with its banner", async ({ page }) => {
  await page.goto("/preview");
  await expect(page.getByText("Sample data", { exact: true })).toBeVisible();
  await expect(globe(page)).toBeVisible();
  await expect(calendar(page)).toBeVisible();
  await expect(cards(page).getByRole("heading").first()).toHaveText(
    "Fabrikam home routers flaw under attack",
  );
  // The test clock is only for the API; the preview's figures are its own.
  expect(LOG_NOW).toBe("2026-11-28T12:00:00Z");
});

test("the globe, the calendar and Companies hit most each say what they count (#21)", async ({ page }) => {
  const days = await api<{ rule: string }>("/v1/days?days=30");
  expect(days.rule).toMatch(/^Counts incidents in which a named organisation was itself hit/);
  await page.goto("/");
  await expect(globe(page).locator("[data-slot=rule]")).toHaveText(days.rule);
  await expect(calendar(page).locator("[data-slot=tracking]")).toContainText(days.rule);
  await expect(page.getByRole("region", { name: "Companies hit most" }).locator("[data-slot=rule]")).toHaveText(
    days.rule,
  );
});
