// Browser seam: the site's security headers (#14). What the content security policy still
// allows, and why, is in docs/wiki/stack-and-hosting.md ("Hardening as built").
import { offline, expect, test, type Page } from "./test";

offline();

function directives(csp: string): Map<string, string[]> {
  return new Map(
    csp
      .split(";")
      .map((d) => d.trim().split(/\s+/))
      .filter((parts) => parts[0])
      .map(([name, ...values]) => [name, values]),
  );
}

for (const path of ["/feed", "/lookup", "/search?q=windows", "/events/unknown", "/how-we-score"]) {
  test(`${path} is served with the security headers`, async ({ request }) => {
    const headers = (await request.get(path)).headers();
    const csp = directives(headers["content-security-policy"]);

    expect(csp.get("default-src")).toEqual(["'none'"]);
    // Inline <script> elements stay allowed (see the wiki); inline event handler attributes,
    // eval and every other origin's scripts do not.
    expect(csp.get("script-src")).toEqual(["'self'", "'unsafe-inline'"]);
    expect(csp.get("script-src-attr")).toEqual(["'none'"]);
    expect(csp.get("object-src")).toEqual(["'none'"]);
    expect(csp.get("base-uri")).toEqual(["'none'"]);
    expect(csp.get("form-action")).toEqual(["'self'"]);
    expect(csp.get("frame-ancestors")).toEqual(["'none'"]);
    expect(csp.get("connect-src")).toEqual(["'self'"]);
    // Publishers' pictures load from whichever https host the publisher names.
    expect(csp.get("img-src")).toEqual(["'self'", "data:", "https:"]);

    expect(headers["strict-transport-security"]).toBe("max-age=63072000; includeSubDomains");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["referrer-policy"]).toBe("no-referrer");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["cross-origin-opener-policy"]).toBe("same-origin");
    expect(headers["permissions-policy"]).toContain("camera=()");
    expect(headers["permissions-policy"]).toContain("geolocation=()");
    expect(headers["permissions-policy"]).toContain("browsing-topics=()");
  });
}

/** Every policy violation the page reports, collected from the moment it starts loading. */
async function watchViolations(page: Page): Promise<() => Promise<string[]>> {
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { __violations: string[] }).__violations = seen;
    document.addEventListener("securitypolicyviolation", (e) =>
      seen.push(`${e.effectiveDirective} ${e.blockedURI}`),
    );
  });
  const console: string[] = [];
  page.on("console", (m) => {
    if (/Content Security Policy|Trusted Type/i.test(m.text())) console.push(m.text());
  });
  return async () => [
    ...console,
    ...(await page.evaluate(() => (window as unknown as { __violations: string[] }).__violations)),
  ];
}

test("browsing and using the site breaks no rule of the policy", async ({ page }) => {
  const violations = await watchViolations(page);

  await page.goto("/feed");
  await expect(page.getByRole("article").first()).toBeVisible();
  await page.getByRole("button", { name: /theme|dark|light/i }).first().click();
  await page.goto("/lookup");
  await page.getByRole("combobox", { name: "Companies or products" }).fill("Windows");
  await page.getByRole("combobox", { name: "Companies or products" }).press("Enter");
  await page.getByRole("button", { name: "Check 1 name" }).click();
  await expect(page.getByRole("region", { name: /^Results for / })).toHaveCount(1);
  await page.goto("/search?q=windows");
  await page.goto("/how-we-score");
  await page.goto("/feed?view=charts");
  // An event page streams its metadata, and an unknown one is the not-found page.
  await page.goto("/feed");
  await page.getByRole("link", { name: "Details", exact: true }).first().click();
  await expect(page).toHaveURL(/\/events\/\d+$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.goto("/events/999999999");

  expect(await violations()).toEqual([]);
});
