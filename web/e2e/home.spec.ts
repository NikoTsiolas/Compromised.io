// Browser seam: the site's shell and the first page (#23), against the API and the seeded test
// database. The owner, 2026-12-01: a left menu like Perplexity's, the Compromised logo centred at
// the top, "more of a newsletter feed sort of thing" using the whole screen; the first page after
// his reference (one large featured incident with its headline over the picture, Latest beside
// it, rows of cards by theme), with no globe, calendar or charts.
import { apiPort, webServerToken } from "./env";
import { offline, expect, test, type Page } from "./test";

offline();

const API = `http://127.0.0.1:${apiPort}`;
// As the site's own server asks (its token), so the rate-limit spec's spent budget never starves
// these reads.
const api = async <T,>(path: string): Promise<T> =>
  (await fetch(`${API}${path}`, { headers: { "X-Compromised-Web": webServerToken } })).json();
const menu = (page: Page) => page.getByRole("navigation", { name: "Menu" });

test("the left menu holds every place, the current one marked, the profile at its foot", async ({ page }) => {
  await page.goto("/");
  const m = menu(page);
  await expect(m.getByRole("link")).toHaveText([
    "Home",
    "Everything",
    "Data breaches",
    "Ransomware",
    "Being exploited",
    "Update now",
    "Scams and warnings",
    "Research",
    "My services",
    "Trends",
    "Terminology",
    "About",
    "Sign in",
  ]);
  await expect(m.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
  // The profile sits at the menu's foot, the menu runs the window's height.
  const signIn = (await m.getByRole("link", { name: "Sign in" }).boundingBox())!;
  expect(signIn.y + signIn.height).toBeGreaterThan(page.viewportSize()!.height - 80);
  // Every place resolves, and says where the reader is.
  for (const [name, path] of [
    ["Everything", "/everything"],
    ["Ransomware", "/t/ransomware"],
    ["My services", "/my-services"],
    ["Trends", "/trends"],
    ["Terminology", "/terminology"],
    ["About", "/about"],
    ["Sign in", "/sign-in"],
  ] as const) {
    await menu(page).getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${path.replace("/", "\\/")}$`));
    await expect(menu(page).getByRole("link", { name, exact: true })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
});

test("the lockup is centred over the content, with search at the top", async ({ page }) => {
  for (const width of [1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const lockup = (await page.getByRole("link", { name: "Compromised, home" }).first().boundingBox())!;
    const main = (await page.locator("main").boundingBox())!;
    expect(Math.abs(lockup.x + lockup.width / 2 - (main.x + main.width / 2))).toBeLessThan(4);
    await expect(page.getByRole("banner").getByRole("button", { name: "Open search" })).toBeVisible();
    // The whole screen beside the menu: the content reaches within 48px of the window's right edge.
    await expect(page.locator("[data-slot=featured]")).toBeVisible();
    const featured = (await page.locator("[data-slot=featured]").boundingBox())!;
    const latest = (await page.locator("[data-slot=latest]").boundingBox())!;
    // beside the 240px menu, inset only by the gutter (and, past 1800px, the content's cap)
    expect(featured.x).toBeLessThanOrEqual(240 + Math.max(0, (width - 240 - 1560) / 2) + 41);
    expect(width - (latest.x + latest.width)).toBeLessThanOrEqual(Math.max(48, (width - 240 - 1560) / 2 + 48));
  }
});

test("the first page: the featured incident's headline over its picture, Latest beside it, then rows by theme", async ({
  page,
}) => {
  const { events } = await api<{ events: { id: number; title: string; organization_hit: boolean }[] }>(
    "/v1/events?limit=100",
  );
  const titles = new Set(events.map((e) => e.title));
  await page.goto("/");
  const featured = page.locator("[data-slot=featured]");
  const headline = featured.getByRole("heading", { level: 2 });
  await expect(headline).toBeVisible();
  expect(titles.has((await headline.textContent())!)).toBe(true);
  // Over the picture's lower part (on a fade over a photo; in ink on the plain ground over a mark
  // or a logo shown whole).
  const pic = (await featured.locator(".post-pic").boundingBox())!;
  const h = (await headline.boundingBox())!;
  expect(h.y).toBeGreaterThan(pic.y + pic.height / 2);
  expect(h.y + h.height).toBeLessThanOrEqual(pic.y + pic.height);
  await expect(headline.getByRole("link")).toHaveAttribute("href", /^\/events\/\d+$/);
  // The featured incident is one in which an organisation was itself hit.
  const id = (await headline.getByRole("link").getAttribute("href"))!.split("/").pop()!;
  expect(events.find((e) => String(e.id) === id)?.organization_hit).toBe(true);

  // Latest beside it on a desktop.
  const latest = page.locator("[data-slot=latest]");
  await expect(latest.getByRole("heading", { name: "Latest", level: 2 })).toBeVisible();
  const f = (await featured.boundingBox())!;
  const l = (await latest.boundingBox())!;
  expect(l.x).toBeGreaterThan(f.x + f.width);
  expect(Math.abs(l.y - f.y)).toBeLessThan(80);
  await expect(latest.getByRole("article").first()).toBeVisible();

  // Rows by theme, each titled with a line saying what it holds, and never fewer than three
  // posts (a row of one or two would leave a hole and nothing to page to).
  const rows = page.locator("[data-slot=theme-row]");
  for (const row of await rows.all()) {
    await expect(row.getByRole("heading", { level: 2 })).toBeVisible();
    await expect(row.locator("p").first()).toHaveText(/\w.+\./);
    expect(await row.getByRole("listitem").count()).toBeGreaterThanOrEqual(3);
  }
  // No globe, calendar or charts here.
  for (const name of ["Where the organisations hit are based", "Incidents each day", "Flaws attackers are using"]) {
    await expect(page.getByRole("region", { name })).toHaveCount(0);
  }
});

test("every post answers what happened, who, how sure, in that order, with how sure in words", async ({ page }) => {
  await page.goto("/");
  const featured = page.locator("[data-slot=featured]");
  await expect(featured).toBeVisible();
  const y = async (sel: string) => (await featured.locator(sel).first().boundingBox())!.y;
  const order = [await y("h2"), await y("[data-slot=what]"), await y("[data-slot=sure]")];
  expect([...order].sort((a, b) => a - b)).toEqual(order);
  await expect(featured.locator("[data-slot=sure]")).toHaveText(/^(Confirmed by|Flaw confirmed by|Reported by|Claimed by|Under investigation|Disputed)/);
  // No bare score on any post.
  expect(await page.locator("main").innerText()).not.toMatch(/\d+\/100/);
  // Each card says who and how sure too.
  for (const card of (await page.locator("[data-slot=card]").all()).slice(0, 6)) {
    await expect(card.locator("[data-slot=kind]")).not.toBeEmpty();
    await expect(card.locator("[data-slot=sure]")).not.toBeEmpty();
  }
});

// The audits of 2026-12-02: "What to do: no source has said yet." on nearly every card, even on
// incidents with steps, read as "nothing to do". A card shows a source's advice or nothing; the
// verdict says how much it asks of customers.
test("no post says that no source has said what to do, and the featured post shows its verdict", async ({ page }) => {
  for (const path of ["/", "/everything", "/t/ransomware", "/t/research"]) {
    await page.goto(path);
    await expect(page.locator("main")).not.toContainText("no source has said yet");
  }
  await page.goto("/");
  const featured = page.locator("[data-slot=featured]");
  const tag = featured.locator("[data-slot=verdict-tag]");
  if (await tag.count()) await expect(tag).toHaveText(/^(Act now|Worth checking|No action needed|Not enough known yet)$/);
});

test("a theme's row pages by three with its buttons", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const row = page.locator("[data-slot=theme-row]").filter({ has: page.getByRole("button", { name: /^Next in / }) });
  const many = row.filter({ has: page.locator("li:nth-child(4)") }).first();
  if ((await many.count()) === 0) test.skip(true, "no row holds more than three posts in this data");
  const next = many.getByRole("button", { name: /^Next in / });
  const prev = many.getByRole("button", { name: /^Previous in / });
  await expect(prev).toBeDisabled();
  const track = many.getByRole("list");
  await next.click();
  await expect.poll(() => track.evaluate((el) => el.scrollLeft)).toBeGreaterThan(100);
  await expect(prev).toBeEnabled();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the lockup is centred, the menu is a bottom bar whose Menu opens every place, and nothing scrolls sideways", async ({
    page,
  }) => {
    await page.goto("/");
    const lockup = (await page.getByRole("link", { name: "Compromised, home" }).first().boundingBox())!;
    expect(Math.abs(lockup.x + lockup.width / 2 - 195)).toBeLessThan(6);
    const bar = page.getByRole("navigation", { name: "Tab bar" });
    await expect(bar.getByRole("link")).toHaveCount(4);
    await bar.getByRole("button", { name: "Menu" }).tap();
    const sheet = page.getByRole("dialog", { name: "Menu" });
    await expect(sheet.getByRole("link", { name: "Terminology" })).toBeVisible();
    await sheet.getByRole("link", { name: "Trends" }).tap();
    await expect(page).toHaveURL(/\/trends$/);
    await expect(sheet).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });

  test("the featured incident leads, Latest follows it, and an incident is in the first screen", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("[data-slot=latest]")).toBeVisible();
    const f = (await page.locator("[data-slot=featured]").boundingBox())!;
    const l = (await page.locator("[data-slot=latest]").boundingBox())!;
    expect(f.y).toBeLessThan(200);
    expect(l.y).toBeGreaterThan(f.y + f.height - 1);
  });
});

test("old addresses land on their new places", async ({ page }) => {
  for (const [from, to] of [
    ["/?tab=ransomware", "/t/ransomware"],
    ["/?tab=under-attack", "/t/being-exploited"],
    ["/?tab=research", "/t/research"],
    ["/?watching=1", "/my-services"],
    ["/feed", "/everything"],
    ["/?company=1Password", "/everything?company=1Password"],
  ] as const) {
    await page.goto(from);
    // (Next.js keeps the old query beside the new address; the page reads only its own keys.)
    const want = new URL(to, "http://x");
    await expect.poll(() => new URL(page.url()).pathname).toBe(want.pathname);
    for (const [k, v] of want.searchParams) expect(new URL(page.url()).searchParams.get(k)).toBe(v);
  }
  for (const path of ["/lookup", "/search", "/how-we-score"]) {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
  }
});

test("My services shows the incidents about the services this reader watches, or says how to start", async ({
  page,
}) => {
  await page.goto("/my-services");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("My services");
  await expect(page.getByRole("link", { name: "Check the services you use" })).toHaveAttribute("href", "/lookup");
  await page.evaluate(() => localStorage.setItem("compromised:watching:v1", JSON.stringify(["1Password"])));
  await page.reload();
  const list = page.getByRole("list", { name: "Incidents you watch" });
  await expect(list.getByRole("article").first()).toBeVisible();
  for (const card of await list.getByRole("article").all()) await expect(card).toContainText("1Password");
  await page.getByRole("button", { name: /^1Password.*stop watching/ }).click();
  await expect(page.getByRole("link", { name: "Check the services you use" })).toBeVisible();
});

test("a picture too small or too far from its frame's shape is shown whole on the ground, not cropped", async ({ page }) => {
  // The seeded SecurityWeek picture is a tiny 4x3 image: blown up and cropped it would be a smear.
  await page.goto("/everything");
  const img = page.getByRole("list", { name: "Everything" }).getByRole("img", { name: "Picture from SecurityWeek" }).first();
  await img.scrollIntoViewIfNeeded();
  await expect(img).toHaveAttribute("data-fit", "contain");
  expect(await img.evaluate((el) => getComputedStyle(el).objectFit)).toBe("contain");
});
