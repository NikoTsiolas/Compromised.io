// Captures the globe widget and its map (2026-12-01) in docs/design/globe-2026-12-01/:
// the compact globe and the open map, on the real log (/) and the sample preview (/preview,
// which carries sample attacker links), light and dark, desktop and phone.
//   BASE_URL=http://127.0.0.1:3000 node scripts/capture-globe.mjs
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "@playwright/test";

const base = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const out =
  process.env.OUT_DIR ??
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../docs/design/globe-2026-12-01");
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
for (const [where, url] of [["log", "/"], ["sample", "/preview"]]) {
  for (const scheme of ["light", "dark"]) {
    for (const [device, viewport] of [["desktop", { width: 1440, height: 1000 }], ["phone", { width: 390, height: 844 }]]) {
      const page = await browser.newPage({ viewport, colorScheme: scheme, reducedMotion: "reduce", timezoneId: "Europe/London" });
      await page.goto(base + url, { waitUntil: "networkidle" });
      await page.evaluate((s) => {
        document.documentElement.classList.toggle("dark", s === "dark");
      }, scheme);
      const globe = page.getByRole("region", { name: "The incident map" });
      await globe.scrollIntoViewIfNeeded();
      await page.waitForTimeout(700);
      await globe.screenshot({ path: path.join(out, `${where}-globe-${device}-${scheme}.png`) });
      await globe.getByRole("button", { name: "Open the map", exact: true }).click();
      const map = page.getByRole("dialog", { name: "The incident map" });
      await map.waitFor();
      if (where === "sample") {
        await map.getByRole("list", { name: "Attacker links" }).getByRole("button").first().click();
      }
      await page.waitForTimeout(900);
      await page.screenshot({ path: path.join(out, `${where}-map-${device}-${scheme}.png`) });
      await page.close();
    }
  }
}
await browser.close();
console.log(`written to ${out}`);
