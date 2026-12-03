// Browser seam: Trends (#23), where the globe, the calendar, the exploited-flaws chart and the
// companies hit most moved from the first page, against the API and the seeded test database. The
// API's clock for places and days is fixed at LOG_NOW (playwright.config.ts). Where a test compares
// the page with the API it reads the API itself. The seeded All tab holds 1Password (the catalog
// places it in Canada), Flight Centre (not in the catalog: not placed), and five events about
// US-based organisations' products.
import { apiPort, webServerToken } from "./env";
import { offline, expect, test, type Page } from "./test";

offline();

test.use({ timezoneId: "Europe/London" });

const API = `http://127.0.0.1:${apiPort}`;
// As the site's own server asks (its token), so the rate-limit spec's spent budget never starves
// these reads.
const api = async <T,>(path: string): Promise<T> =>
  (await fetch(`${API}${path}`, { headers: { "X-Compromised-Web": webServerToken } })).json();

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

const globe = (page: Page) => page.getByRole("region", { name: "Where the organisations hit are based" });
const calendar = (page: Page) => page.getByRole("region", { name: "Incidents each day" });
const map = (page: Page) =>
  page.getByRole("dialog", { name: "Where the organisations hit are based" });

test("Trends holds the instruments, each with what it counts in a line, and the rule once", async ({ page }) => {
  const days = await api<{ rule: string }>("/v1/days?days=30");
  await page.goto("/trends");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Trends");
  for (const name of ["Incidents each day", "Where the organisations hit are based", "Flaws attackers are using", "Companies hit most", "How we count"]) {
    await expect(page.getByRole("region", { name })).toBeVisible();
  }
  for (const name of ["Where the organisations hit are based", "Flaws attackers are using", "Companies hit most"]) {
    await expect(page.getByRole("region", { name }).locator("p").first()).toHaveText(/\w.+\./);
  }
  // What every count counts, said once, as the API says it.
  await expect(page.locator("[data-slot=rule]")).toHaveText(days.rule);
  await expect(page.getByText(days.rule, { exact: true })).toHaveCount(1);
  // (baseline audit, 2026-12-02, #12) The rule and the sources' health sit at the foot, not at
  // the top: the rule after the instruments, and the sources behind one disclosure.
  const calendarTop = (await calendar(page).boundingBox())!.y;
  expect((await page.locator("[data-slot=rule]").boundingBox())!.y).toBeGreaterThan(calendarTop);
  await expect(page.locator("[data-slot=sources] summary")).toBeVisible();
  await expect(page.locator("[data-slot=sources]")).not.toHaveAttribute("open", "");
});

test("the globe counts what it places and says how many incidents are not placed", async ({
  page,
}) => {
  const places = await api<PlacesBody>("/v1/places?days=30");
  expect(places.unplaced).toBeGreaterThan(0);
  await page.goto("/trends");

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
  await page.goto("/trends");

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

test("a dot on the compact globe chooses its place in place, even while it turns, and lists its incidents", async ({
  page,
}) => {
  const places = await api<PlacesBody>("/v1/places?days=30");
  // Since #22 only incidents with an evidenced victim are placed: the seeded data places two
  // (1Password in Canada, Slack in the United States), too few dots to find by sweeping the
  // face. The map's place list (above) covers choosing a place meanwhile.
  test.skip(places.places.length < 3, "fewer than three places to find on the globe's face");
  await page.goto("/trends");
  // Search the face for a dot: point, let the turn stop under the pointer, press.
  test.setTimeout(90_000);
  const box = (await globe(page).locator("canvas").boundingBox())!;
  const heading = page.getByRole("heading", { name: /^Incidents at organisations based in /, level: 3 });
  const steps = 9;
  search: for (let i = 1; i < steps; i++) {
    for (let j = 1; j < steps; j++) {
      const x = box.x + (box.width * i) / steps;
      const y = box.y + (box.height * j) / steps;
      if (Math.hypot(x - (box.x + box.width / 2), y - (box.y + box.height / 2)) > box.width * 0.42) continue;
      await page.mouse.move(x, y);
      await page.waitForTimeout(250);
      await page.mouse.down();
      await page.mouse.up();
      if (await heading.count()) break search;
    }
  }
  await expect(heading).toBeVisible();
  // That place's incidents, as the API lists them, each linking to its page.
  const name = (await heading.textContent())!.replace(/^Incidents at organisations based in (the )?/, "");
  const place = places.places.find((p) => p.name === name)!;
  const listed = page.locator("[data-slot=place]").getByRole("link");
  await expect(listed.first()).toBeVisible();
  for (const link of await listed.all()) {
    expect(place.incidents.map((i) => `/events/${i.id}`)).toContain(await link.getAttribute("href"));
  }
  // The map stays closed: the compact globe chooses in place. A clear way back.
  await expect(map(page)).toBeHidden();
  await page.getByRole("button", { name: /show every place/ }).click();
  await expect(heading).toHaveCount(0);
});


test("the calendar counts stored incidents per day; choosing a day lists that day's incidents", async ({
  page,
}) => {
  const { days, first_tracked_day } = await api<DaysBody>("/v1/days?days=364");
  await page.goto("/trends");

  // 30 days before the first check at LOG_NOW.
  expect(first_tracked_day).toBe("2026-10-29");
  await expect(calendar(page).locator("[data-slot=tracking]")).toContainText("Since 29 Oct");

  // From the week tracking began to the last day of data (baseline audit, 2026-12-02, #11: most
  // of a whole year was empty squares), with one tab stop: Home is Monday 26 October, in the week
  // tracking began and before it, End is the last day, ArrowUp the day before.
  const grid = calendar(page).getByRole("group", { name: /Incidents recorded each day, since 29 Oct/ });
  await grid.focus();
  await page.keyboard.press("Home");
  const status = calendar(page).locator("[aria-live=polite]").first();
  await expect(status).toHaveText(/^Mon 26 Oct: Not tracked yet$/);
  await page.keyboard.press("End");
  await expect(status).not.toHaveText(/Still to come/);

  const last = days.length - 1;
  const ahead = 0;
  const quiet = [...days.keys()].reverse().find((i) => days[i].tracked && days[i].count === 0)!;
  const busy = [...days.keys()].reverse().find((i) => days[i].count > 0)!;
  const upFromEnd = async (n: number) => {
    await page.keyboard.press("End");
    for (let i = 0; i < n; i++) await page.keyboard.press("ArrowUp");
  };
  await upFromEnd(ahead + last - quiet);
  await expect(status).toHaveText(/: No incidents recorded$/);
  // A quiet day is not choosable: Enter opens nothing.
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-slot=day]")).toHaveCount(0);

  await upFromEnd(ahead + last - busy);
  const n = days[busy].count;
  await expect(status).toHaveText(new RegExp(`: ${n} ${n === 1 ? "incident" : "incidents"}$`));
  await page.keyboard.press("Enter");

  // That day's incidents, each linking to its page, with a way back.
  const day = page.locator("[data-slot=day]");
  for (const i of days[busy].incidents) {
    await expect(day.locator(`a[href="/events/${i.id}"]`).first()).toBeAttached();
  }
  await page.getByRole("button", { name: /show every day/ }).click();
  await expect(day).toHaveCount(0);
});


test("the calendar says since when it counts and which way is busier, in one line", async ({ page }) => {
  await page.goto("/trends");
  await expect(calendar(page).locator("[data-slot=tracking]")).toHaveText(/^Since \d{1,2} \w{3}·FewerMore$/);
  await expect(calendar(page).getByRole("list", { name: "Key" })).toHaveCount(0);
});

test("the calendar is one view, the flat year: there is no switch that changes its period", async ({
  page,
}) => {
  await page.goto("/trends");
  await expect(calendar(page).getByRole("button", { name: /stand|flat calendar/i })).toHaveCount(0);
  await expect(calendar(page).getByRole("group", { name: "Calendar view" })).toHaveCount(0);
});

for (const path of ["/", "/trends", "/everything"]) test(`nothing glows, blurs, pulses or loops on ${path}`, async ({ page }) => {
  await page.goto(path);
  await expect(page.locator("main h1, main h2").first()).toBeAttached();
  // Bring every lazy picture in, so each has settled into a photo or a mark.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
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
  await page.goto("/trends");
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

test("Companies hit most ranks the API's counts for the chosen period, each with its mark, bar and count", async ({
  page,
}) => {
  await page.goto("/trends");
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
    // Keyboard focus meets them in the same order (baseline audit, 2026-12-02, #13: it went A to Z).
    await expect
      .poll(() => rows.evaluateAll((els) => els.map((el) => el.querySelector(".crace-name")?.textContent ?? "")))
      .toEqual(items.slice(0, 6).map((o) => o.name));
    // Bars of one length say nothing: with every count equal, only the figures show.
    const level = items.slice(0, 6).every((o) => o.count === items[0].count) && Math.min(6, items.length) > 1;
    await expect(list.locator(".crace-track")).toHaveCount(level ? 0 : Math.min(6, items.length));
  }
});

test("choosing a company on Trends opens its incidents in Everything", async ({ page }) => {
  const { items } = await api<{ items: { name: string; count: number }[] }>("/v1/widgets/most-reported?days=30");
  const name = items[0].name;
  await page.goto("/trends");
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const button = page.getByRole("region", { name: "Companies hit most" }).getByRole("button", { name: new RegExp(`^${escaped} `) });
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/everything\\?company=${encodeURIComponent(name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));
  await expect(page.getByRole("heading", { name: `Everything about ${name}`, level: 1 })).toBeVisible();
});
