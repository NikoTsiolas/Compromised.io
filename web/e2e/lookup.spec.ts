// Browser seam: the lookup page and the one browser-kept watchlist (#12). A reader types several
// names, sees each one's public reports from the last 90 days grouped per name, with the fixed
// disclaimer always in view. Names never leave the browser except in the lookup request's body,
// and the list the reader keeps is the same list as the first page's Watching list.
import { offline, expect, test, type Page, type Request } from "./test";

offline();

test.use({ timezoneId: "America/New_York" });

const ONEPASSWORD =
  "1Password customer data stolen after employee GitHub account breach";
const WINDOWS_ZERO_DAY = "[Synthetic test item] Windows zero-day exploited in attacks";
const DISCLAIMER =
  /shows public reports only\. It cannot tell whether you or your accounts were affected/;

const field = (page: Page) => page.getByRole("combobox", { name: "Companies or products" });
const group = (page: Page, name: string) => page.getByRole("region", { name: `Results for ${name}` });
const groups = (page: Page) => page.getByRole("region", { name: /^Results for / });
const disclaimer = (page: Page) => page.getByRole("note", { name: "What this page can tell you" });

async function addName(page: Page, name: string) {
  await field(page).fill(name);
  await field(page).press("Enter");
}

/** Every request the page sends after this call, for the checks on what leaves the browser. */
function recordRequests(page: Page): Request[] {
  const seen: Request[] = [];
  page.on("request", (r) => seen.push(r));
  return seen;
}

test("My services leads to the lookup page", async ({ page }) => {
  await page.goto("/my-services");
  await page.getByRole("link", { name: "Check the services you use" }).click();
  await expect(page).toHaveURL(/\/lookup$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Check the companies you use");
  await expect(
    page.getByRole("navigation", { name: "Menu" }).getByRole("link", { name: "My services" }),
  ).toHaveAttribute("aria-current", "page");
  // Nothing on the page asks who the reader is.
  await expect(page.locator('input[type="email"], input[type="password"], input[type="tel"]')).toHaveCount(0);
  // (Whole words: catalog names such as "1Password" are not a request for a password.)
  await expect(
    page.getByRole("main").getByText(/\b(sign in|log in|password|email address)\b/i).filter({ visible: true }),
  ).toHaveCount(0);
});

test("several names at once come back grouped per name, with the disclaimer always in view", async ({
  page,
}) => {
  await page.goto("/lookup");
  await expect(disclaimer(page)).toHaveText(DISCLAIMER);

  await addName(page, "1Password");
  // A variant the catalog knows: Windows 11 is Windows.
  await addName(page, "windows 11");
  await addName(page, "Netflix");
  await addName(page, "Zzyzx Holdings");
  await page.getByRole("button", { name: "Check 4 names" }).click();

  await expect(groups(page)).toHaveCount(4);
  expect(
    await groups(page).evaluateAll((els) => els.map((e) => e.getAttribute("aria-label"))),
  ).toEqual([
    "Results for 1Password",
    "Results for windows 11",
    "Results for Netflix",
    "Results for Zzyzx Holdings",
  ]);
  await expect(disclaimer(page)).toBeInViewport();

  // Each group uses the feed's rows: headline, trust line and picture.
  const onePassword = group(page, "1Password");
  await expect(onePassword.getByRole("article").locator(".scard-headline")).toHaveText([ONEPASSWORD]);
  await expect(onePassword.getByRole("article").getByText(/Reported by|Confirmed by|outlet/).first()).toBeVisible();
  await expect(onePassword.getByRole("article").getByRole("img").first()).toBeVisible();
  await expect(onePassword.getByText("1 public report in the last 90 days")).toBeVisible();

  const windows = group(page, "windows 11");
  await expect(windows.getByText("Matched as Windows")).toBeVisible();
  await expect(windows.getByRole("link", { name: WINDOWS_ZERO_DAY, exact: true })).toBeVisible();

  // Known, nothing reported: says so without saying the reader is safe.
  const netflix = group(page, "Netflix");
  await expect(netflix.getByText("No public reports in the last 90 days")).toBeVisible();
  await expect(netflix.getByText(/does not mean .* safe/)).toBeVisible();
  await expect(netflix.getByRole("article")).toHaveCount(0);

  const unknown = group(page, "Zzyzx Holdings");
  await expect(unknown.getByText("No public reports in the last 90 days")).toBeVisible();
  await expect(unknown.getByText(/We do not recognise this name/)).toBeVisible();

  await expect(page.getByText(/you are safe|you're safe|not affected|all clear/i)).toHaveCount(0);
});

test("an event two names share is shown once, and the later group points to it", async ({ page }) => {
  await page.goto("/lookup");
  await addName(page, "Windows");
  await addName(page, "Microsoft");
  await page.getByRole("button", { name: "Check 2 names" }).click();
  await expect(group(page, "Windows").getByRole("link", { name: WINDOWS_ZERO_DAY, exact: true })).toBeVisible();
  const microsoft = group(page, "Microsoft");
  await expect(microsoft.getByRole("article")).toHaveCount(0);
  await expect(microsoft.getByText(/^Shown above under Windows/).first()).toBeVisible();
  await expect(microsoft.getByRole("link", { name: WINDOWS_ZERO_DAY, exact: true })).toBeVisible();
  // Each picture's view-transition name, and so each event, appears once on the page.
  const ids = await page
    .locator("article[aria-labelledby]")
    .evaluateAll((els) => els.map((el) => el.getAttribute("aria-labelledby")));
  expect(new Set(ids).size).toBe(ids.length);
});

test("the names field keeps chips on Escape, and Backspace marks the last chip before removing it", async ({
  page,
}) => {
  await page.goto("/lookup");
  await addName(page, "Netflix");
  await addName(page, "Zzyzx Holdings");
  const chips = page.getByRole("button", { name: /^Remove / });
  await expect(chips).toHaveCount(2);
  await field(page).press("Escape");
  await field(page).press("Escape");
  await expect(chips).toHaveCount(2);
  await field(page).press("Backspace");
  await expect(chips).toHaveCount(2);
  await field(page).press("Backspace");
  await expect(page.getByRole("button", { name: "Remove Netflix" })).toHaveCount(1);
  await expect(chips).toHaveCount(1);
  // A name the catalog spells differently, case aside, takes the catalog's spelling.
  await addName(page, "netflix");
  await expect(page.getByRole("button", { name: "Remove Netflix" })).toHaveCount(1);
  await addName(page, "1PASSWORD");
  await expect(page.getByRole("button", { name: "Remove 1Password" })).toHaveCount(1);
});

test("suggestions come from the catalog without sending what the reader types", async ({ page }) => {
  await page.goto("/lookup");
  await field(page).click();
  await page.waitForLoadState("networkidle");
  const requests = recordRequests(page);
  await field(page).pressSequentially("1pass", { delay: 30 });
  await expect(page.getByRole("option", { name: "1Password" })).toBeVisible();
  // An alias finds its entry too.
  await field(page).fill("office 365");
  await expect(page.getByRole("option", { name: /Microsoft Office/ })).toBeVisible();
  await page.getByRole("option", { name: /Microsoft Office/ }).click();
  await expect(page.getByRole("button", { name: "Remove Microsoft Office" })).toBeVisible();
  expect(requests.map((r) => r.url())).toEqual([]);
});

test("the lookup request carries names in its body, never in the URL, and is never cached", async ({
  page,
}) => {
  await page.goto("/lookup");
  const requests = recordRequests(page);
  await addName(page, "Chrome");
  await addName(page, "Quokka Marker Holdings");
  const answer = page.waitForResponse(
    (r) => new URL(r.url()).pathname === "/api/lookup" && r.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Check 2 names" }).click();
  const response = await answer;
  expect(response.headers()["cache-control"]).toBe("no-store");
  await expect(groups(page)).toHaveCount(2);

  for (const request of requests) {
    // A result's own links ("Everything about Chrome") may be prefetched by the router once the
    // results show: that address is the result's organisation, not what the reader typed.
    if (request.headers()["next-router-prefetch"] || /[?&]_rsc=/.test(request.url())) continue;
    expect(request.url()).not.toMatch(/quokka|chrome/i);
  }
  // (The suggestion list, fetched once when the page opened, carries nothing typed.)
  const lookups = requests.filter((r) => new URL(r.url()).pathname === "/api/lookup");
  expect(lookups.map((r) => [r.method(), new URL(r.url()).pathname, new URL(r.url()).search])).toEqual([
    ["POST", "/api/lookup", ""],
  ]);
  expect(lookups[0].postDataJSON()).toEqual({ names: ["Chrome", "Quokka Marker Holdings"] });
  await expect(page).toHaveURL(/\/lookup$/);
});

test("the watchlist is the first page's Watching list: add from a lookup, keep it across a reload, check it in one press", async ({
  page,
}) => {
  await page.goto("/lookup");
  await expect(page.getByText("Your list is empty.")).toBeVisible();
  await addName(page, "windows 11");
  await page.getByRole("button", { name: "Check 1 name" }).click();
  // The catalog's name is kept, so the Feed's posts about it match.
  await group(page, "windows 11").getByRole("button", { name: "Watch Windows" }).first().click();
  const list = page.getByRole("list", { name: "Watched companies" });
  await expect(list.getByRole("listitem")).toHaveText([/^Windows/]);

  // The posts elsewhere share the list (search shows full posts with Watch).
  await page.goto("/search?view=full");
  await page
    .getByRole("region", { name: "Search results" })
    .getByRole("article")
    .filter({ has: page.getByRole("link", { name: ONEPASSWORD, exact: true }) })
    .getByRole("button", { name: "Watch 1Password" }).first()
    .click();

  await page.goto("/lookup");
  await page.reload();
  await expect(list.getByRole("listitem")).toHaveText([/^Windows/, /^1Password/]);
  await page.getByRole("button", { name: "Check all 2" }).click();
  await expect(groups(page)).toHaveCount(2);
  expect(
    await groups(page).evaluateAll((els) => els.map((e) => e.getAttribute("aria-label"))),
  ).toEqual(["Results for Windows", "Results for 1Password"]);
  await expect(group(page, "1Password").getByRole("link", { name: ONEPASSWORD, exact: true })).toBeVisible();
  await expect(disclaimer(page)).toBeVisible();

  await page.getByRole("button", { name: "Stop watching Windows" }).click();
  await expect(list.getByRole("listitem")).toHaveText([/^1Password/]);
});

test.describe("when the browser refuses local storage", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new DOMException("blocked", "SecurityError");
        },
      });
    });
  });

  test("the lookup still works and the list degrades to none kept", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/lookup");
    await expect(page.getByText(/This browser is not letting us keep a list/)).toBeVisible();
    await addName(page, "1Password");
    await page.getByRole("button", { name: "Check 1 name" }).click();
    await expect(group(page, "1Password").getByRole("article")).toHaveCount(1);
    await group(page, "1Password").getByRole("button", { name: "Watch 1Password" }).first().click();
    await expect(page.getByRole("list", { name: "Watched companies" }).getByRole("listitem")).toHaveCount(1);

    await page.reload();
    await expect(page.getByText("Your list is empty.")).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

  test("the tab bar's My services reaches the lookup page, and results fit the screen", async ({ page }) => {
    await page.goto("/search?view=full");
    const bar = page.getByRole("navigation", { name: "Tab bar" });
    await bar.getByRole("link", { name: "My services" }).tap();
    await page.getByRole("link", { name: "Check the services you use" }).tap();
    await expect(page).toHaveURL(/\/lookup$/);
    await expect(bar.getByRole("link", { name: "My services" })).toHaveAttribute("aria-current", "page");
    for (const box of await bar.getByRole("link").all()) {
      const b = (await box.boundingBox())!;
      expect(b.height).toBeGreaterThanOrEqual(44);
      expect(b.x + b.width).toBeLessThanOrEqual(375);
    }

    await addName(page, "1Password");
    await addName(page, "Netflix");
    await page.getByRole("button", { name: "Check 2 names" }).tap();
    await expect(groups(page)).toHaveCount(2);
    await expect(disclaimer(page)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);

    // Scrolled to the end, the last group sits above the tab bar.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    // The scroll may be smooth; wait for it to land before measuring.
    await expect
      .poll(async () => {
        const lastBox = (await group(page, "Netflix").boundingBox())!;
        const barBox = (await bar.locator(".tbb").boundingBox())!;
        return lastBox.y + lastBox.height <= barBox.y;
      })
      .toBe(true);
  });
});
