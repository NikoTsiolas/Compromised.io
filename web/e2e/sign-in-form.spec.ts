// Browser seam: the sign-in form is sent once and never swapped for a fresh copy (flaky sign-in
// on CI, 2026-12-03, run 47191842723). Until then the form sat in a Suspense fallback and the
// page's request-dependent copy streamed in after it: when that arrived after the reader (or a
// test) had typed, React replaced the form with an empty one and "Email me a sign-in link" was
// stopped by the empty required field, so no request was ever made.
import { expect, offline, test } from "./test";

offline();

const FORM = 'action="/api/account/sign-in"';

for (const path of ["/sign-in", "/sign-in?error=busy", "/sign-in?deleted=1"]) {
  test(`${path} sends one sign-in form, outside anything streamed in later`, async ({ request }) => {
    const html = await (await request.get(path)).text();
    expect(html.split(FORM).length - 1).toBe(1);
  });
}

test("an address typed before the page finishes streaming is still there to send", async ({ page }) => {
  await page.goto("/sign-in");
  const input = page.getByLabel("Email address");
  const typed = await input.elementHandle();
  await input.fill(`early-${Date.now()}@example.com`);
  // Every streamed part has arrived and been put in place.
  await page.waitForLoadState("load");
  await page.waitForFunction(() => !document.querySelector('template[id^="B:"], div[hidden][id^="S:"]'));
  expect(await typed!.evaluate((el) => el.isConnected)).toBe(true);
  await expect(input).toHaveValue(/^early-/);
});

test("the problem and the deleted notice still show, and Check your email replaces the form", async ({ page }) => {
  await page.goto("/sign-in?error=busy");
  await expect(page.locator("main").getByRole("alert")).toHaveText(/Too many sign-in requests/);
  await expect(page.getByLabel("Email address")).toHaveAttribute("aria-describedby", /email-problem/);
  await page.goto("/sign-in?error=email");
  await expect(page.getByLabel("Email address")).toHaveAttribute("aria-invalid", "true");
  await page.goto("/sign-in?deleted=1");
  await expect(page.locator("main").getByRole("status")).toHaveText("Your account and everything in it has been deleted.");
  await page.goto("/sign-in?sent=1");
  await expect(page.getByRole("status").getByRole("heading", { level: 1 })).toHaveText("Check your email");
  await expect(page.getByRole("button", { name: "Email me a sign-in link" })).toBeHidden();
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
});
