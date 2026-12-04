// Browser seam: the service picker's remaining audit items (round 1 phone and desktop audits,
// 2026-12-02): everyday services before IT products, its own Clear instead of the browser's blue
// cross, no 'Add "Chase"' beside JPMorgan Chase, the other name a search matched, no wall of
// letter discs, and what happens next beside the list on a desktop.
import { expect, offline, test } from "./test";

offline();

const list = "Companies and apps";

test("everyday apps, shops and services come before products for IT teams", async ({ page }) => {
  await page.goto("/services");
  const tiles = page.getByRole("list", { name: list }).getByRole("button");
  await expect(tiles.first()).toBeVisible();
  const first = (await tiles.evaluateAll((b) => b.slice(0, 24).map((x) => x.textContent ?? ""))).join("|");
  for (const it of ["GitHub", ".NET", "NGINX", "VMware vSphere", "Cisco", "Fortinet"]) expect(first).not.toContain(it);
});

test("search has its own Clear, and a name already listed under another spelling offers no Add", async ({ page }) => {
  await page.goto("/services");
  const search = page.getByRole("searchbox", { name: /companies and apps/ });
  await search.fill("Chase");
  await expect(page.getByRole("list", { name: list })).toContainText("JPMorgan Chase");
  await expect(page.locator("[data-slot=add-typed]")).toHaveCount(0);

  await search.fill("Microsoft 365");
  await expect(page.getByRole("list", { name: list }).locator("[data-slot=alias]").first()).toHaveText(
    "Includes Microsoft 365",
  );
  await expect(page.locator("[data-slot=add-typed]")).toHaveCount(0);

  // Ours clears (the browser's own blue cross is hidden in globals.css).
  await page.locator("[data-slot=clear-search]").click();
  await expect(search).toHaveValue("");
  await expect(page.locator("[data-slot=clear-search]")).toHaveCount(0);

  // A name the catalog does not know can still be added.
  await search.fill("Acme Payroll");
  await expect(page.locator("[data-slot=add-typed]")).toBeVisible();
});

// Audit, 2026-12-03: names from our incident log have no catalog key; keyed by a null key, React
// left a dozen unrelated tiles on screen beside "1 match".
test("a search leaves only the matching tiles, the count says how many, and no key repeats", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("/services");
  const search = page.getByRole("searchbox", { name: /companies and apps/ });
  const tiles = page.getByRole("list", { name: list }).getByRole("button");
  for (const q of ["Chase", "Microsoft 365", "Flight", "1Password"]) {
    await search.fill(q);
    const heading = page.getByRole("heading", { level: 2, name: /^\d+ match(es)?$/ });
    await expect(heading).toBeVisible();
    const n = Number((await heading.textContent())!.split(" ")[0]);
    await expect(tiles).toHaveCount(n);
    for (const text of await tiles.allTextContents()) {
      const t = text.toLowerCase();
      expect(t.includes(q.toLowerCase()) || t.includes(`includes ${q.toLowerCase()}`)).toBe(true);
    }
  }
  await search.fill("");
  expect(errors.filter((e) => /same key/i.test(e))).toEqual([]);
});

test("no tile shows a letter disc in place of a mark", async ({ page }) => {
  await page.goto("/services");
  const tiles = page.getByRole("list", { name: list }).getByRole("button");
  await expect(tiles.first()).toBeVisible();
  // A tile either shows a drawn mark (an svg or an image) or only its name. A one-letter brand
  // ("X", first screen since 2026-12-04) may have a one-letter name; that is its name, not a disc.
  const letters = await tiles.evaluateAll((all) =>
    all.filter((t) => {
      const name = (t.textContent ?? "").trim();
      return [...t.querySelectorAll("span")].some((s) => {
        const text = (s.textContent ?? "").trim();
        return /^[A-Z0-9]$/.test(text) && text !== name;
      });
    }).length,
  );
  expect(letters).toBe(0);
});

test("on a desktop, the side list says what happens next", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/services");
  await expect(page.locator("[data-slot=what-next]")).toContainText("What happens next");
});
