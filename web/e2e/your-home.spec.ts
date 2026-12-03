// Browser seam: Home for a first-time and a returning reader, and the service picker (v1 layouts,
// #29, mocks A, B and C; the owner, 2026-12-02: Home for a returning reader leads with their
// services and their state; the picker is its own page, reached from one slim prompt). Seeded as
// feed.spec.ts: the real 1Password story has general guidance and a verdict for its customers.
import { signInWith } from "./sign-in";
import { expect, offline, test } from "./test";

offline();

const VERDICT = /^(Act now|Worth checking|No action needed|Not enough known yet)$/;

test("a first visit gets one slim prompt into the picker, and nothing about anyone's services", async ({ page }) => {
  await page.goto("/");
  const prompt = page.locator("[data-slot=first-visit]");
  await expect(prompt).toContainText("See the apps and shops you use first");
  await expect(prompt).toContainText("no account needed");
  await expect(page.locator("[data-slot=your-home]")).toHaveCount(0);
  await prompt.getByRole("link", { name: "Choose your services" }).click();
  await expect(page).toHaveURL(/\/services$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("What do you use?");
});

test("signed out, the picker keeps choices in this browser and Home then leads with them", async ({ page }) => {
  await page.goto("/services");
  const tile = page.getByRole("list", { name: "Companies and apps" }).getByRole("button", { name: "1Password", exact: true });
  await tile.click();
  await expect(tile).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("list", { name: "Chosen services" })).toContainText("1Password");
  await expect(page.locator("[data-slot=chosen-count]")).toHaveText("1");

  // A name the catalog does not know is added as typed.
  await page.getByRole("searchbox", { name: /companies and apps/ }).fill("Acme Payroll");
  await page.locator("[data-slot=add-typed]").click();
  await expect(page.getByRole("list", { name: "Chosen services" })).toContainText("Acme Payroll");

  await page.reload();
  await expect(page.getByRole("list", { name: "Companies and apps" }).getByRole("button", { name: "1Password", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.locator("[data-slot=done]").click();
  await expect(page).toHaveURL(/\/$/);

  // Home: each service and its state, then the incident that asks something of it, its next step,
  // and For you with its reasons.
  const glance = page.locator("[data-slot=glance]");
  const onePassword = glance.locator("[data-slot=service]", { hasText: "1Password" });
  await expect(onePassword.locator("[data-slot=verdict-tag]")).toHaveText(VERDICT);
  await expect(glance.locator("[data-slot=service]", { hasText: "Acme Payroll" })).toContainText("No reports in our log");
  await expect(page.locator("[data-slot=first-visit]")).toHaveCount(0);

  const lead = page.locator("[data-slot=lead]");
  await expect(lead).toContainText("1Password, one of your services, has an incident.");
  await expect(lead.locator("[data-slot=next-step]")).toContainText(/^Next: /);
  await expect(lead.getByRole("link", { name: "Continue" })).toHaveAttribute("href", /^\/events\/\d+#event-do-part$/);
  // Never a statement that the reader was hit.
  // (A step that asks the reader to check what the company says is an instruction, not that.)
  await expect(page.getByRole("main")).not.toContainText(/(?<!says )you (are|were|may be) (affected|compromised|exposed)/i);

  // Ticking the step on the incident moves Home's next step on.
  const first = (await lead.locator("[data-slot=next-step] p").first().textContent())!.replace(/^Next: /, "");
  await lead.getByRole("link", { name: "Continue" }).click();
  const step = page.locator("[data-section=event-do]").getByRole("listitem").filter({ hasText: first }).getByRole("checkbox");
  await step.click();
  await page.goto("/");
  await expect(page.locator("[data-slot=lead] [data-slot=next-step]")).not.toContainText(first);
});

test("signed in, the picker keeps choices on the account, and Home reads them from there", async ({ page }) => {
  await signInWith(page);
  await page.goto("/services");
  await expect(page.locator("[data-slot=chosen]")).toContainText("Kept on your account.");
  const tile = page.getByRole("list", { name: "Companies and apps" }).getByRole("button", { name: "1Password", exact: true });
  await tile.click();
  await expect(tile).toHaveAttribute("aria-pressed", "true");
  // Kept on the account, not in this browser.
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByRole("list", { name: "Companies and apps" }).getByRole("button", { name: "1Password", exact: true })).toHaveAttribute("aria-pressed", "true");

  await page.goto("/");
  await expect(page.locator("[data-slot=glance] [data-slot=service]", { hasText: "1Password" })).toBeVisible();
  await expect(page.locator("[data-slot=for-you], [data-slot=lead]").first()).toBeVisible();

  // Taking it off empties Home's part again.
  await page.goto("/services");
  await page.getByRole("button", { name: "Remove 1Password" }).click();
  await expect(page.locator("[data-slot=chosen-count]")).toHaveText("0");
  await page.goto("/");
  await expect(page.locator("[data-slot=first-visit]")).toBeVisible();
});

test("cards and Latest show each incident's verdict as a mark and a word, never a tinted fill", async ({ page }) => {
  await page.goto("/");
  const tags = page.locator("main [data-slot=verdict-tag]");
  await expect(tags.first()).toBeVisible();
  for (const tag of (await tags.all()).slice(0, 6)) {
    await expect(tag).toHaveText(VERDICT);
    expect(await tag.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
  }
});

// Round 1 phone audit (Ruth): at 200% browser zoom a phone is 195 CSS pixels wide; the lead
// headline was drawn over the "Choose" band and the page scrolled sideways.
test("Home at 200% zoom on a phone: no sideways scroll, and the lead headline stays below the prompt", async ({ page }) => {
  await page.setViewportSize({ width: 195, height: 422 });
  await page.goto("/");
  await expect(page.locator("[data-slot=featured] h2")).toBeVisible();
  await expect(page.locator("[data-slot=first-visit]")).toBeVisible();
  const prompt = await page.locator("[data-slot=first-visit]").boundingBox();
  const headline = await page.locator("[data-slot=featured] h2").boundingBox();
  expect(headline!.y).toBeGreaterThanOrEqual(prompt!.y + prompt!.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(195);
});

test("with large text, service names on Home wrap instead of being cut", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("compromised:watching:v1", JSON.stringify(["1Password", "Microsoft Office"])),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  const name = page
    .locator("[data-slot=service]", { hasText: "Microsoft Office" })
    .getByText("Microsoft Office", { exact: true });
  await expect(name).toBeVisible();
  expect(await name.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
});

// Round 1 audits: the picker's count and Done sat four screens down on a phone; the browser's
// own clear cross; IT products first; 'Add "Chase"' beside JPMorgan Chase.
test("the picker on a phone: everyday services first, a sticky count with Done, its own Clear, no Add for a known name", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/services");
  const list = page.getByRole("list", { name: "Companies and apps" });
  await expect(list.getByRole("button").first()).toBeVisible();
  const firstNames = await list.getByRole("button").evaluateAll((b) => b.slice(0, 12).map((x) => x.textContent ?? ""));
  for (const it of ["GitHub", ".NET", "NGINX", "VMware vSphere", "Cisco"]) expect(firstNames.join("|")).not.toContain(it);

  await expect(page.locator("[data-slot=chosen-bar]")).toHaveCount(0);
  await list.getByRole("button").first().click();
  const bar = page.locator("[data-slot=chosen-bar]");
  await expect(bar).toContainText("1 chosen");
  await expect(bar).toBeInViewport();
  await expect(bar.getByRole("link", { name: "Done" })).toHaveAttribute("href", "/");

  const search = page.getByRole("searchbox", { name: /companies and apps/ });
  await search.fill("Chase");
  await expect(list).toContainText("JPMorgan Chase");
  await expect(page.locator("[data-slot=add-typed]")).toHaveCount(0);
  await page.locator("[data-slot=clear-search]").click();
  await expect(search).toHaveValue("");
  await search.fill("Acme Payroll");
  await expect(page.locator("[data-slot=add-typed]")).toBeVisible();
});

// Round 1 desktop audit (Marco): Home could not say what was new since his last visit.
test("each service tile dates its latest report and marks what is new since the last visit", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("compromised:watching:v1", JSON.stringify(["1Password", "Acme Payroll"]));
    if (!sessionStorage.getItem("seeded")) {
      sessionStorage.setItem("seeded", "1");
      localStorage.setItem("compromised:home-visit:v1", "2020-01-01T00:00:00Z");
    }
  });
  await page.goto("/");
  const tiles = page.locator("[data-slot=glance] [data-slot=service]");
  // Newest change first: the service with reports before the one with none.
  await expect(tiles.first()).toContainText("1Password");
  await expect(tiles.first().locator("[data-slot=latest-report]")).toContainText(/Latest report \d{1,2} \w{3} \d{4}/);
  await expect(tiles.first().locator("[data-slot=new-since]")).toHaveText("New since your last visit");
  await expect(tiles.last()).toContainText("No reports in our log");
  // A reload in the same tab keeps the marks; the next visit starts from this one.
  await page.reload();
  await expect(tiles.first().locator("[data-slot=new-since]")).toBeVisible();
  expect(Date.parse(await page.evaluate(() => localStorage.getItem("compromised:home-visit:v1") ?? ""))).toBeGreaterThan(
    Date.parse("2026-01-01"),
  );
});

test("a first visit marks nothing as new", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("compromised:watching:v1", JSON.stringify(["1Password"])));
  await page.goto("/");
  await expect(page.locator("[data-slot=glance] [data-slot=latest-report]").first()).toBeVisible();
  await expect(page.locator("[data-slot=new-since]")).toHaveCount(0);
});

test("an incident whose steps were started here leads Home's Next", async ({ page }) => {
  await page.goto("/everything");
  await page
    .getByRole("heading", { name: "1Password customer data stolen after employee GitHub account breach", exact: true })
    .first()
    .getByRole("link")
    .click();
  await expect(page).toHaveURL(/\/events\/\d+$/);
  const id = /\/events\/(\d+)$/.exec(page.url())![1];
  const answer = await page.request.post("/api/for-you", {
    data: { services: ["1Password", "Google", "Microsoft", "Chrome", "WhatsApp", "Apple"], started: { [id]: ["not-a-step"] } },
  });
  expect(answer.ok()).toBe(true);
  expect((await answer.json()).lead?.id).toBe(id);
});

test("signed in, Home's one h1 comes before its other headings", async ({ page }) => {
  await signInWith(page, ["1Password"]);
  await page.goto("/");
  await expect(page.locator("[data-slot=glance]")).toBeVisible();
  const first = await page.locator("main").locator("h1, h2, h3").first().evaluate((el) => el.tagName);
  expect(first).toBe("H1");
});
