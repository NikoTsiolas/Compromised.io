// The incident log's figures as the page uses them (#18), shared by the real page and the
// sample preview. The API computes names, places and day counts; nothing here guesses a place.
import type { Days, IncidentRef, Places } from "@/lib/api";
import { categoryLabel, type FeedItem } from "@/lib/feed";

export type { Days, IncidentRef, Places };

/** The periods the globe offers, in days. The page loads the longest and narrows it here. */
export const PERIODS = [7, 30, 90] as const;
export type Period = (typeof PERIODS)[number];
export const DEFAULT_PERIOD: Period = 30;

export type Place = Places["places"][number];
export type Origin = NonNullable<Places["origins"]>[number];

/** The places and the not-placed incidents published in the last `days` days of `places`. */
export function inPeriod(places: Places, days: number) {
  const since = Date.parse(places.until) - days * 86_400_000;
  const recent = (i: IncidentRef) => Date.parse(i.published_at) >= since;
  const list = places.places
    .map((p) => {
      const incidents = p.incidents.filter(recent);
      return { ...p, incidents, count: incidents.length };
    })
    .filter((p) => p.count > 0)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  const unplaced = places.unplaced_incidents.filter(recent);
  const placed = list.reduce((n, p) => n + p.count, 0);
  // The attacker links narrow the same way; they are never part of the places' total.
  const origins = (places.origins ?? [])
    .map((o) => {
      const incidents = o.incidents.filter(recent);
      return { ...o, incidents, count: incidents.length };
    })
    .filter((o) => o.count > 0)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  const unattributed = (places.unattributed_incidents ?? []).filter(recent);
  return { places: list, unplaced, total: placed + unplaced.length, origins, unattributed };
}

/** The incident's name as the API sends it; sample items without one fall back to the same
 * template (organisation plus plain category). */
export function incidentName(item: FeedItem): string {
  if (item.name) return item.name;
  const what = (item.categoryName ?? categoryLabel(item.category ?? "other")).toLowerCase();
  return item.organization ? `${item.organization} ${what}` : `${what[0].toUpperCase()}${what.slice(1)}, organisation not named`;
}

/** When the incident last changed: its newest report. */
export function lastChanged(item: FeedItem): string {
  return item.sources.reduce(
    (latest, s) => (Date.parse(s.publishedAt) > Date.parse(latest) ? s.publishedAt : latest),
    item.publishedAt,
  );
}

export const incidents = (n: number) => `${n} ${n === 1 ? "incident" : "incidents"}`;

/** "19 Oct 2026", a UTC calendar day. */
export function longDay(iso: string): string {
  return new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Places whose English name takes "the" in running text ("based in the United States"). */
const WITH_THE = new Set([
  "United States",
  "United Kingdom",
  "Netherlands",
  "Philippines",
  "United Arab Emirates",
  "Czech Republic",
  "Bahamas",
  "Gambia",
  "Maldives",
  "Dominican Republic",
  "Central African Republic",
  "Democratic Republic of the Congo",
  "Republic of the Congo",
  "Ivory Coast",
  "Marshall Islands",
  "Solomon Islands",
  "Comoros",
  "Seychelles",
]);

/** A place's name as it reads in a sentence: "the United States", "Canada". */
export function inPlace(name: string): string {
  return WITH_THE.has(name) ? `the ${name}` : name;
}

