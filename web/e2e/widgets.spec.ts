// Browser seam: the widget rail beside the Feed's posts (the first page has no rail since #18;
// its exploited-flaws chart is tested in incident-log.spec.ts). Readers can reorder the widgets
// by pointer or keyboard; the arrangement is kept in this browser only. Moving the rail to the
// other side was a feature of the Featured page, which #18 replaced, so it is not tested here.
// The seed loads no KEV catalog, so the chart and recently exploited show their empty states
// here; widget-data.spec.ts fills them and checks the populated widgets.
import { offline, expect, test, type Page } from "./test";

offline();

const rail = (page: Page) => page.getByRole("complementary", { name: "Widgets" });
const widgetTitles = (page: Page) => rail(page).getByRole("heading", { level: 2 });
const feed = (page: Page) => page.getByRole("region", { name: "All posts" });
/** The rail's handlers are live once it has read the stored arrangement. */
const railReady = (page: Page) => expect(rail(page)).toHaveAttribute("data-ready", "true");

const DEFAULT_ORDER = [
  "Flaws attackers are using",
  "Recently exploited",
  "Most reported organisations",
  "Source status",
];

test("the rail sits to the right of the feed with the default widgets", async ({ page }) => {
  await page.goto("/feed");

  await expect(widgetTitles(page)).toHaveText(DEFAULT_ORDER);
  const railBox = (await rail(page).boundingBox())!;
  const feedBox = (await feed(page).boundingBox())!;
  expect(railBox.x).toBeGreaterThan(feedBox.x + feedBox.width - 1);
});

test("the chart and recently exploited stay quietly empty before the KEV catalog is fetched", async ({
  page,
}) => {
  await page.goto("/feed");

  // The seed loads no KEV catalog, so there is no history yet and no invented figure.
  const chart = rail(page).getByRole("region", { name: "Flaws attackers are using" });
  await expect(chart).toContainText("No figures yet");
  await expect(chart.locator("[data-month]")).toHaveCount(0);
  await expect(
    rail(page).getByRole("region", { name: "Recently exploited" }),
  ).toContainText("Nothing listed yet.");
});

test("source status shows each source's last successful check", async ({ page }) => {
  await page.goto("/feed");

  const sources = rail(page).getByRole("list", { name: "Sources" }).getByRole("listitem");
  await expect(sources).toHaveCount(14);
  const bleeping = sources.filter({ hasText: "BleepingComputer" });
  await expect(bleeping).toHaveAttribute("data-state", "ok");
  await expect(bleeping.locator("time")).toHaveAttribute(
    "datetime",
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/,
  );
  await expect(sources.filter({ hasText: "The Record" })).toContainText("Not checked yet");
});

test("a widget moves by keyboard and stays there after a reload", async ({ page }) => {
  await page.goto("/feed");
  await railReady(page);

  const grip = rail(page).getByRole("button", { name: "Move Source status" });
  await grip.focus();
  await page.keyboard.press("ArrowUp");
  await expect(widgetTitles(page)).toHaveText([
    "Flaws attackers are using",
    "Recently exploited",
    "Source status",
    "Most reported organisations",
  ]);
  await expect(grip).toBeFocused();
  await expect(page.getByRole("status").filter({ hasText: "Source status moved to position 3 of 4" })).toHaveCount(1);

  await page.keyboard.press("Home");
  await expect(widgetTitles(page).first()).toHaveText("Source status");

  await page.reload();
  await expect(widgetTitles(page)).toHaveText([
    "Source status",
    "Flaws attackers are using",
    "Recently exploited",
    "Most reported organisations",
  ]);
});

test("a widget can be dragged to a new place by its handle", async ({ page }) => {
  await page.goto("/feed");
  await railReady(page);

  const grip = rail(page).getByRole("button", { name: "Move Most reported organisations" });
  const target = rail(page).getByRole("region", { name: "Flaws attackers are using" });
  const card = (await rail(page).getByRole("region", { name: "Most reported organisations" }).boundingBox())!;
  const from = (await grip.boundingBox())!;
  const to = (await target.boundingBox())!;
  // The rail places a held card by its own middle, so aim that middle at the target's top:
  // how far the pointer must travel depends on how tall the (now populated) card is.
  const gripInCard = from.y + from.height / 2 - card.y;
  const dropY = Math.max(1, to.y - card.height / 2 + gripInCard);

  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2, dropY, { steps: 12 });
  await page.mouse.up();

  await expect(widgetTitles(page).first()).toHaveText("Most reported organisations");
  await page.reload();
  await expect(widgetTitles(page).first()).toHaveText("Most reported organisations");
});

test("the page works when the browser refuses local storage", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("blocked", "SecurityError");
      },
    });
  });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/feed");

  await expect(widgetTitles(page)).toHaveText(DEFAULT_ORDER);
  await railReady(page);
  await rail(page).getByRole("button", { name: "Move Source status" }).focus();
  await page.keyboard.press("Home");
  await expect(widgetTitles(page).first()).toHaveText("Source status");
  expect(errors).toEqual([]);
});

test("the footer shows that ingestion is live", async ({ page }) => {
  await page.goto("/");

  // Since #18 the sources' status is in the footer, not the masthead.
  await expect(page.getByRole("banner").getByRole("status")).toHaveCount(0);
  const indicator = page.getByRole("contentinfo").getByRole("status");
  await expect(indicator).toContainText("Live");
  await expect(indicator).toHaveAttribute("data-status", "live");
});
