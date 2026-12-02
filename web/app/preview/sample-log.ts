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
      { id: "sample-2", name: "Northwind Pharmacy says patient prescriptions were exposed in a breach", published_at: "2026-11-26T13:05:00Z" },
      { id: "sample-4", name: "Woodgrove Hospital diverts ambulances after IT systems go down", published_at: "2026-11-26T10:15:00Z" },
      ref("Contoso Bank confirms a data breach", 3),
      ref("Ransomware attack takes Proseware payroll systems offline", 6),
      ref("Alpine Ski House resets passwords after a leak", 11),
      ref("Coho Winery confirms a data breach", 19),
    ]),
    place("GB", "United Kingdom", 53.0, -1.8, [
      { id: "sample-5", name: "Adatum Messaging denies report that user chats were leaked", published_at: "2026-11-26T09:02:00Z" },
      ref("Margie's Travel confirms a data breach", 5),
      ref("Ransomware attack takes Lucerne Publishing systems offline", 14),
    ]),
    place("DE", "Germany", 51.2, 10.4, [
      ref("Trey Research confirms a data breach", 9),
    ]),
    place("JP", "Japan", 36.6, 138.3, [ref("Wingtip Toys says attackers reached its order system", 1)]),
    place("AU", "Australia", -25.7, 134.5, [ref("Ransomware attack takes Fourth Coffee systems offline", 7), ref("Graphic Design Institute confirms a data breach", 52)]),
    place("BR", "Brazil", -10.8, -52.9, [ref("Relecloud confirms a data breach", 2)]),
    place("CA", "Canada", 56.1, -106.3, [ref("Tailwind Traders resets passwords after a leak", 24)]),
    place("IN", "India", 22.9, 79.6, [ref("VanArsdel confirms a data breach", 16)]),
  ],
  unplaced: 2,
  unplaced_incidents: [ref("Blue Yonder Airlines confirms a data breach", 4), ref("Southridge Video finds malware on its streaming servers", 21)],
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
        name: ["Contoso Bank confirms a data breach", "Ransomware attack takes Proseware payroll systems offline", "Margie's Travel confirms a data breach", "Trey Research confirms a data breach", "Relecloud confirms a data breach", "Coho Winery confirms a data breach"][(n + k) % 6],
        published_at: `${date}T12:00:00Z`,
      })),
    });
  }
  return { first_tracked_day: days[days.length - tracked].date, days, rule: SAMPLE_RULE };
})();

/** Who the sample events' sources say was hit, and what kind of event each is (#22). */
export const SAMPLE_ROLES: Record<string, { victims: string[]; products: string[]; type: string }> = {
  "sample-1": { victims: [], products: ["Fabrikam home routers"], type: "Exploitation" },
  "sample-2": { victims: ["Northwind Pharmacy"], products: [], type: "Data breach" },
  "sample-3": { victims: ["Tailspin Logistics"], products: [], type: "Attacker claim" },
  "sample-4": { victims: ["Woodgrove Hospital"], products: [], type: "Ransomware" },
  "sample-5": { victims: ["Adatum Messaging"], products: [], type: "Data breach" },
  "sample-6": { victims: [], products: ["Litware Office Suite"], type: "Vulnerability" },
  "sample-7": { victims: [], products: [], type: "Research" },
  "sample-8": { victims: [], products: ["Fabrikam OS"], type: "Patch release" },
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
