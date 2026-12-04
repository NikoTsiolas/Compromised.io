// Browser seam: the Home prototype of 2026-12-03 (claude/home-experience). Three boxes about the
// reader (their services, their next step, this week), the picker in the first box on a first
// visit, then one column of story cards with Done, Share and responses. Seeded as feed.spec.ts:
// the real 1Password story has a verdict for its customers and general guidance.
import { expect, offline, test, type Page } from "./test";

offline();

const ONEPASSWORD = "1Password customer data stolen after employee GitHub account breach";

const pick = async (page: Page, name: string) => {
  const box = page.locator("[data-slot=services-box]");
  await box.getByRole("searchbox", { name: "Find a company or app" }).fill(name);
  await box.getByRole("list", { name: "Companies and apps" }).getByRole("button", { name, exact: true }).click();
  await box.getByRole("searchbox", { name: "Find a company or app" }).fill("");
};

test("a first visit: the services box is the picker, and the other two boxes fill in as logos are tapped", async ({ page }) => {
  await page.goto("/");
  const services = page.locator("[data-slot=services-box]");
  await expect(services).toHaveAttribute("data-mode", "picker");
  await expect(services.getByRole("heading")).toHaveText("What do you use?");
  await expect(page.locator("[data-slot=next-empty]")).toContainText("Pick what you use");
  await expect(page.locator("[data-slot=week-box]")).toContainText("new in the log");
  await expect(page.locator("[data-slot=stories]").getByRole("heading", { level: 2 }).first()).toHaveText("Latest in the log");

  await pick(page, "1Password");
  // still the picker after a tap: the reader may tap more
  await expect(services).toHaveAttribute("data-mode", "picker");
  await expect(page.locator("[data-slot=week-box]")).toContainText("new for your services");
  await expect(page.locator("[data-slot=next-step]")).toBeVisible();
  await expect(page.locator("[data-slot=next-incident]")).toBeVisible();

  await services.locator("[data-slot=picker-done]").click();
  await expect(services).toHaveAttribute("data-mode", "board");
  const tile = services.getByRole("link", { name: /^1Password: / });
  await expect(tile).toHaveAttribute("href", /^\/events\/\d+$/);
  // never a statement about the reader (a step asking them to check what a company says is an
  // instruction, not that)
  await expect(page.getByRole("main")).not.toContainText(/(?<!says )you('re| are| were| may be) (safe|affected|compromised|exposed)/i);
});

test("the next step is ticked in place, the next one follows, and when all are done the service is stamped handled", async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("seeded")) {
      sessionStorage.setItem("seeded", "1");
      localStorage.setItem("compromised:watching:v1", JSON.stringify(["1Password"]));
    }
  });
  await page.goto("/");
  const next = page.locator("[data-slot=next-box]");
  await expect(next.locator("[data-slot=check-key]")).toBeVisible();
  const total = Number((await next.getByText(/^\d+ of \d+$/).textContent())!.split(" of ")[1]);
  for (let i = 1; i <= total; i++) {
    await expect(next.getByText(`${i} of ${total}`)).toBeVisible();
    await next.locator("[data-slot=check-key]").click();
  }
  await expect(next).toContainText("Every step is done.");
  await expect(page.locator("[data-slot=services-box] [data-slot=handled-stamp]")).toHaveText("Handled");

  // kept in this browser
  await page.reload();
  await expect(page.locator("[data-slot=next-box]")).toContainText("Every step is done.");
});

test("a story card: picture, verdict chip, headline with its source line, one step, actions and an inert comments slot", async ({ page }) => {
  await page.goto("/");
  const card = page.locator("[data-slot=story]").filter({ hasText: ONEPASSWORD });
  await card.scrollIntoViewIfNeeded();
  await expect(card.locator("[data-slot=verdict-tag]")).toBeVisible();
  await expect(card.locator("[data-slot=source-line]")).toContainText(/\S/);
  await expect(card.getByRole("heading", { level: 3 }).getByRole("link")).toHaveAttribute("href", /^\/events\/\d+$/);
  await expect(card.getByRole("list", { name: "Responses" }).getByRole("button")).toHaveCount(3);
  await expect(card.locator("[data-slot=comments-slot]")).toHaveAttribute("aria-disabled", "true");
  await expect(card.locator("[data-slot=comments-slot]").locator("button, a, textarea, input")).toHaveCount(0);

  // Done is kept in this browser
  const done = card.locator("[data-slot=done]");
  await done.click();
  await expect(done).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  const again = page.locator("[data-slot=story]").filter({ hasText: ONEPASSWORD }).locator("[data-slot=done]");
  await expect(again).toHaveAttribute("aria-pressed", "true");

  // signed out, a response asks to sign in instead
  await page.locator("[data-slot=story]").filter({ hasText: ONEPASSWORD }).locator("[data-reaction=useful]").click();
  await expect(page.locator("[data-slot=story]").filter({ hasText: ONEPASSWORD }).getByRole("status")).toContainText("Sign in to respond");
});

test("Share opens the incident's share card, which carries nothing about the reader's services", async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("seeded")) {
      sessionStorage.setItem("seeded", "1");
      localStorage.setItem("compromised:watching:v1", JSON.stringify(["1Password", "Acme Payroll"]));
    }
  });
  await page.goto("/");
  const card = page.locator("[data-slot=story]").filter({ hasText: ONEPASSWORD }).first();
  await card.locator("[data-slot=share]").click();
  const sheet = page.locator("[data-slot=share-sheet]");
  const image = sheet.locator("[data-slot=share-card]");
  await expect(image).toHaveAttribute("src", /^\/share-card\/\d+$/);
  await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(1200);
  await expect(sheet.locator("[data-slot=save-card]")).toHaveAttribute("href", /^\/share-card\/\d+$/);

  const response = await page.request.get((await image.getAttribute("src"))!);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("image/png");
  expect((await page.request.get("/share-card/not-a-number")).status()).toBe(404);
});

test.describe("under reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("the week's globe stands still", async ({ page }) => {
    await page.goto("/");
    const globe = page.locator("[data-slot=week-globe]");
    await expect(globe).toBeVisible();
    const first = await globe.evaluate((el: HTMLCanvasElement) => el.toDataURL());
    await page.waitForTimeout(1200);
    expect(await globe.evaluate((el: HTMLCanvasElement) => el.toDataURL())).toBe(first);
  });
});

test("the globe turns slowly otherwise, the only thing on the page that loops", async ({ page }) => {
  await page.goto("/");
  const globe = page.locator("[data-slot=week-globe]");
  await expect(globe).toBeVisible();
  const first = await globe.evaluate((el: HTMLCanvasElement) => el.toDataURL());
  await page.waitForTimeout(1500);
  expect(await globe.evaluate((el: HTMLCanvasElement) => el.toDataURL())).not.toBe(first);
});

test("the Home before the prototype stays reachable while the owner compares", async ({ page }) => {
  await page.goto("/home-classic");
  await expect(page.locator("[data-slot=first-visit]")).toBeVisible();
});
