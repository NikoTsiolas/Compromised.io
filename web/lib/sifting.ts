// How a reader sifts the first page (#19, restructured 2026-12-01 after the outside review the
// owner passed on): one main view (Incidents, Vulnerabilities, Research); filters (the type within
// the view, the date, one organisation, and known exploitation where it applies); a sort (Latest
// or Trending); and Watching, the reader's own view. Everything lives in the address, so a view
// can be shared and the back button keeps it; the old `?tab=` addresses land on their view.
import type { FeedItem } from "@/lib/feed";

export type View = "incidents" | "vulnerabilities" | "research";
export type Sort = "latest" | "trending";

export type Sifting = {
  view: View;
  /** Incidents: "breaches" or "ransomware" (the API's tab ids); null for any type. */
  type: string | null;
  /** Vulnerabilities: only those known to be used in attacks (the API's "under-attack"). */
  exploited: boolean;
  /** Reported in the past 7 or 30 days; null for any time. */
  days: 7 | 30 | null;
  company: string | null;
  sort: Sort;
  watching: boolean;
};

export const VIEWS: { id: View; label: string }[] = [
  { id: "incidents", label: "Incidents" },
  { id: "vulnerabilities", label: "Vulnerabilities" },
  { id: "research", label: "Research" },
];

export const TYPES: { id: string; label: string }[] = [
  { id: "breaches", label: "Breaches" },
  { id: "ransomware", label: "Ransomware" },
];

export const DATES: { days: 7 | 30 | null; label: string }[] = [
  { days: null, label: "Any time" },
  { days: 7, label: "Past 7 days" },
  { days: 30, label: "Past 30 days" },
];

export const FIRST: Sifting = {
  view: "incidents",
  type: null,
  exploited: false,
  days: null,
  company: null,
  sort: "latest",
  watching: false,
};

type Query = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

/** The sifting an address asks for, old `?tab=` addresses included. */
export function fromQuery(q: Query): Sifting {
  const s: Sifting = { ...FIRST };
  const tab = one(q.tab);
  if (tab === "breaches" || tab === "ransomware") s.type = tab;
  else if (tab === "under-attack") Object.assign(s, { view: "vulnerabilities", exploited: true });
  else if (tab === "update-now") s.view = "vulnerabilities";
  else if (tab === "research") s.view = "research";
  else if (tab === "trending") s.sort = "trending";
  const view = one(q.view);
  if (view === "vulnerabilities" || view === "research") s.view = view;
  const type = one(q.type);
  if (s.view === "incidents" && TYPES.some((t) => t.id === type)) s.type = type!;
  if (s.view === "vulnerabilities" && one(q.exploited) === "1") s.exploited = true;
  const days = Number(one(q.days));
  if (days === 7 || days === 30) s.days = days;
  const company = one(q.company);
  if (company && company.length <= 120) s.company = company;
  if (one(q.sort) === "trending") s.sort = "trending";
  if (one(q.watching) === "1") s.watching = true;
  return s;
}

/** The address's query for a sifting, in a fixed order; empty for the first page. */
export function toQuery(s: Sifting): string {
  const q = new URLSearchParams();
  if (s.view !== "incidents") q.set("view", s.view);
  if (s.type) q.set("type", s.type);
  if (s.exploited) q.set("exploited", "1");
  if (s.days) q.set("days", String(s.days));
  if (s.company) q.set("company", s.company);
  if (s.sort === "trending") q.set("sort", "trending");
  if (s.watching) q.set("watching", "1");
  return q.toString();
}

/** An organisation was itself hit (#21); the sample, which has no flag, goes by its tabs. */
export const wasHit = (i: FeedItem) =>
  i.hit ?? (i.tabs ?? []).some((t) => t === "breaches" || t === "ransomware");

/** Whether an item belongs to the view and its type, before the other filters. Watching is the
 * reader's own view across every kind (watching Microsoft keeps the Windows flaws too), unless
 * a type is chosen as well. */
export function inView(s: Sifting, i: FeedItem): boolean {
  const tabs = i.tabs ?? [];
  if (s.watching && !s.type && !s.exploited) return true;
  if (s.view === "research") return tabs.includes("research");
  if (s.view === "vulnerabilities")
    return s.exploited ? tabs.includes("under-attack") : tabs.includes("update-now") || tabs.includes("under-attack");
  // Any type: the API's own list of incidents (an attacker claim nobody else reported is never in
  // it), narrowed to those in which an organisation was itself hit. A type: the API's list for it
  // (Ransomware includes the claims, said as claims).
  if (s.type) return tabs.includes(s.type);
  return wasHit(i) && (tabs.length === 0 || tabs.includes("all"));
}

/** Every item the page holds, once each: its own list first, then each kind's list. */
export function pool(items: FeedItem[], views?: Record<string, FeedItem[]>): FeedItem[] {
  const seen = new Map<string, FeedItem>();
  for (const i of [...items, ...Object.values(views ?? {}).flat()]) {
    if (!seen.has(i.id)) seen.set(i.id, i);
  }
  return [...seen.values()];
}

/** The heading over the cards. */
export function headingFor(s: Sifting): string {
  if (s.company) return `Incidents at ${s.company}`;
  if (s.watching) return "Incidents you watch";
  if (s.view === "research") return "Research";
  if (s.view === "vulnerabilities") return s.exploited ? "Vulnerabilities known to be exploited" : "Vulnerabilities";
  const type = TYPES.find((t) => t.id === s.type);
  return type ? type.label : s.sort === "trending" ? "Trending incidents" : "Latest incidents";
}
