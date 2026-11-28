// Browser seam: the API's per-client rate limit (#14) seen from outside. The suite's API allows
// a direct client only RATE_LIMIT_PER_MINUTE requests (playwright.config.ts), far fewer than the
// suite's pages make; the site keeps working because its server proves itself with
// WEB_SERVER_TOKEN and is counted on its own budget, while a direct caller is refused.
import { apiPort, directBudget } from "./env";
import { offline, expect, test } from "./test";

offline();

test("a direct API client over its budget is refused, while the site keeps working", async ({
  page,
  playwright,
}) => {
  const direct = await playwright.request.newContext({ baseURL: `http://127.0.0.1:${apiPort}` });
  const statuses: number[] = [];
  for (let i = 0; i <= directBudget; i++) {
    statuses.push((await direct.get("/v1/tabs")).status());
  }
  expect(statuses.at(-1)).toBe(429);
  const refused = await direct.get("/v1/tabs");
  expect(refused.status()).toBe(429);
  expect(Number(refused.headers()["retry-after"])).toBeGreaterThanOrEqual(1);
  await direct.dispose();

  // Pages and the lookup, which go through the site's server, still answer.
  await page.goto("/");
  await expect(page.getByRole("article").first()).toBeVisible();
  const lookup = await page.request.post("/api/lookup", { data: { names: ["Microsoft"] } });
  expect(lookup.status()).toBe(200);
});
