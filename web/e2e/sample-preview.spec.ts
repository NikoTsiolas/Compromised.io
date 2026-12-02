// The sample-data preview shows the components later tickets fill, with invented values, under a
// banner that cannot be missed. It is built only when SAMPLE_PREVIEW=1 (never in production).
import { offline, expect, test } from "./test";

offline();

test("the preview is labelled as sample data and shows every populated field", async ({
  page,
}) => {
  await page.goto("/preview");

  const notice = page.getByRole("note", { name: "Sample data notice" });
  await expect(notice).toContainText("Sample data");
  await expect(notice).toContainText("None of it is real.");
  await page.mouse.wheel(0, 1500);
  await expect(notice).toBeInViewport();
  await expect(page.locator("[data-slot=featured]")).toBeVisible();
  await expect(page.getByText("AI summary").first()).toBeVisible();
  await expect(page.locator("[data-slot=sure]").first()).toHaveText(/\w/);
  // Sample incidents have no page, so their headlines are not links.
  await expect(page.locator("main").getByRole("heading").getByRole("link")).toHaveCount(0);
  // General guidance has its own label and always its caution, apart from a source's advice.
  const guidance = page.locator("[data-slot=todo][data-kind=guidance]").first();
  await expect(guidance).toContainText("General guidance:");
  await expect(guidance.locator("[data-slot=guidance-caution]")).toHaveText(
    "AI-assisted general advice for this kind of incident, not from a source. Check it before you act on it.",
  );
  // The sample Trends shows the globe and the calendar under the same banner.
  await page.goto("/preview/trends");
  await expect(page.getByRole("note", { name: "Sample data notice" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Where the organisations hit are based" })).toContainText(
    "United States",
  );
  await expect(page.getByRole("region", { name: "Incidents each day" })).toContainText("Since");
});

test("the exploitation chart highlights spike months and reads out each month by keyboard", async ({
  page,
}) => {
  await page.goto("/preview/trends");
  const chart = page.getByRole("region", { name: "Flaws attackers are using" });
  const months = chart.locator("[data-month]");
  await expect(months).toHaveCount(12);
  const spikes = chart.locator("[data-month][data-spike]");
  expect(await spikes.count()).toBeGreaterThan(0);
  // Spike months carry their value as a visible label, so colour is never the only signal.
  await expect(spikes.first()).toContainText(/\d+/);

  // One tab stop; arrow keys move between months; the tooltip follows focus.
  await chart.getByRole("button", { name: /^November 2026/ }).focus();
  const tooltip = chart.getByRole("tooltip");
  await expect(tooltip).toContainText("November 2026");
  await page.keyboard.press("Home");
  await expect(chart.getByRole("button", { name: /^December 2025/ })).toBeFocused();
  await expect(tooltip).toContainText("December 2025");

  const spike = await spikes.first().getAttribute("data-month");
  await page.keyboard.press("End");
  const spikeButton = chart.getByRole("button", { name: new RegExp(`^${spike}.*spike`) });
  await spikeButton.focus();
  await expect(tooltip).toContainText("Notable");

  // Every value is also available as a table.
  await expect(chart.getByRole("table")).toHaveCount(1);
  // Only the frequency view exists until the other two are confirmed.
  await expect(chart.getByRole("radio")).toHaveCount(0);
});

test("the chart tooltip also appears on hover", async ({ page }) => {
  await page.goto("/preview/trends");
  const chart = page.getByRole("region", { name: "Flaws attackers are using" });
  await chart.locator("[data-month][data-spike]").first().hover();
  await expect(chart.getByRole("tooltip")).toContainText("Notable");
});


// The owner, 2026-12-01: "maybe we can have the sources expanded? so show like 3 of them then
// expand". One line says where the sources stand, the ones in trouble come first, three show, and
// the rest open on request.
test("the sources are one line of state, the failing first, three shown and the rest on request", async ({
  page,
}) => {
  await page.goto("/preview/trends");
  const sources = page.getByRole("region", { name: "Sources" });
  await expect(sources.locator("[data-slot=sources-state]")).toHaveText(
    "6 sources checked: 1 failing, 1 late, 1 not checked yet",
  );
  const list = sources.getByRole("list", { name: "Sources" });
  await expect(list.getByRole("listitem")).toHaveCount(3);
  await expect(list.getByRole("listitem").first()).toContainText("Sample claims tracker");
  await expect(list.getByRole("listitem").nth(1)).toContainText("Placeholder Daily");
  const more = sources.getByRole("button", { name: "Show all 6 sources" });
  await expect(more).toHaveAttribute("aria-expanded", "false");
  await more.click();
  await expect(list.getByRole("listitem")).toHaveCount(6);
  await sources.getByRole("button", { name: "Show fewer sources" }).click();
  await expect(list.getByRole("listitem")).toHaveCount(3);
});
