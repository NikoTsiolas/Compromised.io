// SAMPLE DATA for the incident log's globe and calendar on /preview (#18). Invented figures that
// exist only to show the design populated. Organisations are fictional (Microsoft's sample
// company names) and the countries are made up for them; nothing here describes a real incident.
// Ids start with "sample-" so no sample incident links to an event page.
// Imported only by app/preview/page.preview.tsx.
import type { Days, IncidentRef, Places } from "@/lib/incident-log";

import { SAMPLE_NOW } from "./sample-events";

const DAY = 86_400_000;
const at = (daysAgo: number, hour = 12) =>
  new Date(SAMPLE_NOW.getTime() - daysAgo * DAY + (hour - 15) * 3_600_000).toISOString();
let next = 100;
const ref = (name: string, daysAgo: number): IncidentRef => ({
  id: `sample-${next++}`,
  name,
  published_at: at(daysAgo),
});

const place = (
  country: string,
  name: string,
  lat: number,
  lon: number,
  incidents: IncidentRef[],
) => ({ country, name, lat, lon, count: incidents.length, incidents });

/** The API's sentence for what is counted (#21, scope.HIT_RULE), as the real page shows it. */
const SAMPLE_RULE =
  "Counts incidents in which a named organisation was itself hit: a breach, a leak, a ransomware or supply-chain attack or another attack on it, reported by a news outlet or an official source. A security flaw in a product is not counted as its maker being hit.";

export const SAMPLE_PLACES: Places = {
  rule: SAMPLE_RULE,
  days: 90,
  since: at(90),
  until: SAMPLE_NOW.toISOString(),
  total: 0, // filled below
  places: [
    place("US", "United States", 39.8, -98.6, [
      { id: "sample-2", name: "Northwind Pharmacy data breach", published_at: "2026-11-26T13:05:00Z" },
      { id: "sample-4", name: "Woodgrove Hospital ransomware attack", published_at: "2026-11-26T10:15:00Z" },
      ref("Contoso Bank data breach", 3),
      ref("Proseware payroll ransomware attack", 6),
      ref("Alpine Ski House password leak", 11),
      ref("Coho Winery data breach", 19),
      ref("Wingtip Toys security flaw", 40),
      // A vendor's monthly patches, one incident each (the shape that made a place's list a long
      // run of near-identical rows before it was grouped, #19).
      ref("Fabrikam Office security flaw", 2),
      ref("Fabrikam Office security flaw", 8),
      ref("Fabrikam Office security flaw", 15),
      ref("Fabrikam Office security flaw", 22),
      ref("Fabrikam OS security flaw", 4),
      ref("Fabrikam OS security flaw", 12),
      ref("Fabrikam OS security flaw", 26),
    ]),
    place("GB", "United Kingdom", 53.0, -1.8, [
      { id: "sample-5", name: "Adatum Messaging data breach", published_at: "2026-11-26T09:02:00Z" },
      ref("Margie's Travel data breach", 5),
      ref("Lucerne Publishing ransomware attack", 14),
    ]),
    place("DE", "Germany", 51.2, 10.4, [
      { id: "sample-1", name: "Fabrikam home routers flaw under attack", published_at: "2026-11-26T14:32:00Z" },
      ref("Trey Research data breach", 9),
    ]),
    place("JP", "Japan", 36.6, 138.3, [ref("Litware Office Suite security flaw", 1)]),
    place("AU", "Australia", -25.7, 134.5, [ref("Fourth Coffee ransomware attack", 7), ref("Graphic Design Institute data breach", 52)]),
    place("BR", "Brazil", -10.8, -52.9, [ref("Relecloud data breach", 2)]),
    place("CA", "Canada", 56.1, -106.3, [ref("Tailwind Traders password leak", 24)]),
    place("IN", "India", 22.9, 79.6, [ref("VanArsdel data breach", 16)]),
  ],
  unplaced: 2,
  unplaced_incidents: [ref("Blue Yonder Airlines data breach", 4), ref("Southridge Video malware attack", 21)],
  // Attacker links: the groups and who attributed them are the catalog's (real attributions);
  // the reports naming them are invented.
  origins: [
    {
      country: "CN",
      name: "China",
      lat: 35.0,
      lon: 103.8,
      count: 2,
      actors: [{ name: "Salt Typhoon", attributed_by: "the US government and its allies (2024)" }],
      incidents: [ref("Sample report: Salt Typhoon in a telecom network", 3), ref("Sample report: Salt Typhoon campaign", 17)],
    },
    {
      country: "RU",
      name: "Russia",
      lat: 56.0,
      lon: 45.0,
      count: 1,
      actors: [{ name: "APT29", attributed_by: "the US and UK governments (2021)" }],
      incidents: [ref("Sample report: APT29 targets cloud email", 9)],
    },
  ],
  unattributed: 1,
  unattributed_incidents: [ref("Sample report: a ransomware group with no known country", 6)],
  origin_rule:
    "A red ring marks a country that a government has publicly linked a named attacker group to, for each report naming that group. Most reports name no group, and criminal groups are never given a country.",
};
SAMPLE_PLACES.total =
  SAMPLE_PLACES.places.reduce((n, p) => n + p.count, 0) + SAMPLE_PLACES.unplaced;

/** 364 days ending on the sample's "now", tracked for the last 31; counts from a fixed pattern. */
export const SAMPLE_DAYS: Days = (() => {
  const end = Date.UTC(2026, 10, 26);
  const tracked = 31;
  const pattern = [2, 0, 1, 3, 1, 0, 0, 4, 2, 1, 0, 2, 5, 1, 0, 1, 2, 0, 3, 1, 1, 0, 2, 6, 1, 0, 1, 3, 2, 1, 4];
  const days: Days["days"] = [];
  for (let n = 363; n >= 0; n--) {
    const date = new Date(end - n * DAY).toISOString().slice(0, 10);
    const isTracked = n < tracked;
    const count = isTracked ? pattern[tracked - 1 - n] : 0;
    days.push({
      date,
      tracked: isTracked,
      count,
      incidents: Array.from({ length: count }, (_, k) => ({
        id: `sample-day-${date}-${k}`,
        name: ["Contoso Bank data breach", "Proseware payroll ransomware attack", "Margie's Travel data breach", "Trey Research data breach", "Relecloud data breach", "Coho Winery data breach"][(n + k) % 6],
        published_at: `${date}T12:00:00Z`,
      })),
    });
  }
  return { first_tracked_day: days[days.length - tracked].date, days, rule: SAMPLE_RULE };
})();

/** The sample events' names, as the API's fixed template would give them (organisation plus
 * plain category; an unconfirmed attacker claim says so). */
export const SAMPLE_NAMES: Record<string, string> = {
  "sample-1": "Fabrikam home routers flaw under attack",
  "sample-2": "Northwind Pharmacy data breach",
  "sample-3": "Tailspin Logistics ransomware claim",
  "sample-4": "Woodgrove Hospital ransomware attack",
  "sample-5": "Adatum Messaging data breach",
  "sample-6": "Litware Office Suite security flaw",
  "sample-7": "Security research, organisation not named",
  "sample-8": "Fabrikam's security updates for Fabrikam OS, 10 November 2026: 18 flaws",
};

/** The feed tabs the sample events would be in under the API's scope rules (for the sidebar). */
export const SAMPLE_TABS_OF: Record<string, string[]> = {
  "sample-1": ["all", "update-now", "under-attack"],
  "sample-2": ["all", "breaches"],
  "sample-3": ["ransomware"],
  "sample-4": ["all", "ransomware"],
  "sample-5": ["all", "breaches"],
  "sample-6": ["all", "update-now"],
  "sample-7": ["research"],
  "sample-8": ["all", "update-now"],
};
