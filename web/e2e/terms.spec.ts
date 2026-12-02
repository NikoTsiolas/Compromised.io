// Browser seam: terms explained in place, and the Terminology page (#23). The owner, 2026-12-01:
// jargon and CVE numbers stay visible, each with an explanation, plus a terminology section. An
// explanation is reached by pointer (hover), by keyboard (it is a button) and by touch (a tap).
import { offline, expect, test, type Page } from "./test";

offline();

/** The first term a reader can see: inside its sentence's visible lines (a long one is cut). */
async function firstTerm(page: Page) {
  const all = page.locator("main button.term");
  await expect(all.first()).toBeAttached();
  const i = await all.evaluateAll((els) =>
    els.findIndex((el) => {
      const box = (el.closest("p") ?? el.parentElement!).getBoundingClientRect();
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.top >= box.top - 1 && r.bottom <= box.bottom + 1;
    }),
  );
  expect(i).toBeGreaterThanOrEqual(0);
  return all.nth(i);
}

test("the Terminology page lists every term in plain words, each with its own address", async ({ page }) => {
  await page.goto("/terminology");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Terminology");
  const terms = page.locator("dl > div");
  expect(await terms.count()).toBeGreaterThanOrEqual(14);
  for (const id of ["cve", "zero-day", "supply-chain", "ransomware", "phishing", "rce", "exploit", "patch", "data-breach", "data-leak", "attacker-claim"]) {
    await expect(page.locator(`#${id} dd`)).toHaveText(/\w.+\./);
  }
});

test("a term in a post opens its plain explanation by keyboard and by pointer", async ({ page }) => {
  await page.goto("/everything");
  const term = await firstTerm(page);
  await expect(term).toBeVisible();
  const word = (await term.textContent())!;
  // Keyboard.
  await term.focus();
  await page.keyboard.press("Enter");
  const tip = page.locator("[data-slot=popover-content]");
  await expect(tip).toBeVisible();
  await expect(tip.getByRole("link", { name: "All terms" })).toHaveAttribute("href", /^\/terminology#/);
  await page.keyboard.press("Escape");
  await expect(tip).toBeHidden();
  // Pointer.
  await term.hover();
  await expect(tip).toBeVisible();
  expect(word.length).toBeGreaterThan(1);
});

test.describe("on a touch phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("a tap on a term opens its explanation", async ({ page }) => {
    await page.goto("/everything");
    const term = await firstTerm(page);
    await term.scrollIntoViewIfNeeded();
    await term.tap();
    await expect(page.locator("[data-slot=popover-content]")).toBeVisible();
  });
});
