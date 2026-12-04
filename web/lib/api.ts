// Client for the Compromised API. Server-side only: API_URL is not exposed to the browser.
import { cache } from "react";

export type EventSource = {
  record_id: number;
  publisher: string;
  url: string;
  headline: string;
  excerpt: string;
  published_at: string;
  /** This source's own feed image (#19); null when off, absent or an attacker claim. */
  image?: PublisherImage | null;
  /** An attacker claim (a claims tracker): never a photo. */
  claim?: boolean;
};

/** The verification states in docs/wiki/trust-labels-and-score.md. */
export type VerificationStatus =
  | "confirmed"
  | "reported"
  | "claimed"
  | "investigating"
  | "disputed";

/** Label, score and the outlets counted: always shown together, never the score alone. */
export type Trust = {
  status: VerificationStatus;
  /** Reader-facing wording, e.g. "Reported by 3 news outlets". Show it as sent. */
  label: string;
  /** 0-100, from the formula on the "How we score" page. */
  score: number;
  /** Publishers the score counted, earliest first. */
  sources: string[];
};

/** One event as the API returns it. */
export type FeedEvent = {
  id: number;
  /** The incident's displayed headline (#22): the earliest publisher's own words, or a fixed
   * template for a structured entry or a release. Never "<organisation> <category>". */
  headline?: string;
  /** The same value as `headline`, kept for older clients. */
  title: string;
  /** What kind of event it is (#22), apart from its topic: "breach", "research", ... */
  event_type?: string;
  /** The event type in plain words ("Data breach", "Research"). */
  event_type_label?: string;
  /** False for research, announcements, legal or policy news and commentary (#22). */
  is_incident?: boolean;
  /** Who was hit, what was involved, who maintains it and who described it (#22), each with
   * the source's own words or field that says so. A victim is never filled from a mention. */
  roles?: { victims: Role[]; products: Role[]; vendors: Role[]; reporters: Role[] };
  published_at: string;
  first_seen_at: string;
  category: string;
  category_label: string;
  commentary: boolean;
  /** "unknown" when no organization is known. */
  affected_organization: string;
  organization_key: string | null;
  /** The affected product's vendor ("Microsoft" for Windows), or null (#14). */
  organization_vendor?: string | null;
  /** The web address whose logo readers know for the organisation, from the catalog (#20). */
  organization_domain?: string | null;
  logo_key: string | null;
  tabs: string[];
  /** Plain-language summary written by the model; show it labelled "AI summary". */
  summary: string | null;
  /** Only when a source states the action. */
  action_line: string | null;
  enrichment: "ai" | "rules";
  source_count: number;
  /** Earliest first; the first source's headline is the event title. */
  sources: EventSource[];
  /** Null only before the event is first assessed. */
  trust: Trust | null;
  /** The publisher's own feed image, or null (none, or images switched off). */
  image?: PublisherImage | null;
  /** A press or official source says, in its own words, it is being investigated (#19). */
  investigating?: boolean;
  /** How surely the organisation was named ("strong" from a catalog match) (#21). */
  organization_confidence?: "strong" | "weak" | null;
  /** The organisation was itself hit, not only a maker of a flawed product (#21). */
  organization_hit?: boolean;
  /** A vendor's release of several flaws on one day, with its one-line summary (#21). */
  release?: { kind: "patch_release" | "exploited_list"; summary: string } | null;
  /** Every CVE identifier the sources name, sorted (#10). */
  cves?: string[];
  /** How the attack worked, when a source says; null when not identified (#10). */
  attack_vector?: string | null;
  /** Groups a source names or a claim source credits (#10). */
  threat_actors?: string[];
  /** Real page views (contract section 1). */
  views?: number;
  /** Count per reaction kind, every kind present. */
  reactions?: Reactions;
  /** Null for non-incidents. */
  verdict?: Verdict | null;
  /** The first general step, for a card (contract section 13); null with no guidance. */
  first_step?: { id: string; title: string } | null;
  /** A plain sentence written by fixed rules for CISA catalog entries; null otherwise. */
  plain_summary?: string | null;
  /** The source's advice in plain words (CISA entries); null otherwise. */
  action_plain?: string | null;
  /** "listed": the date is when CISA added it to its list, not when it was first reported. */
  date_kind?: "listed" | "reported";
};

/** One role in an incident (#22) and the evidence for it. */
export type Role = {
  name: string;
  key: string | null;
  record_id: number | null;
  publisher: string | null;
  /** The record's own words, or a structured field's value when `field` is set. */
  evidence: string;
  field: string | null;
};

/** One event for its own page (GET /v1/events/{id}): the feed's shape plus the CVE identifiers
 * its sources name, and what makes the page worth opening (docs/api-incident-substance.md). Every
 * field from that contract is optional here, so a page built against an older API still renders. */
export type EventDetail = FeedEvent & {
  cves: string[];
  /** The signed-in reader's reaction kinds; null when no session was sent. */
  my_reactions?: ReactionKind[] | null;
  /** The signed-in reader's ticked steps; null signed out or with no guidance. */
  progress?: Progress | null;
  /** What a source says to do, with where it came from. Shown before the general guidance. */
  /** `plain`: the same advice in plain words, written by fixed rules for CISA entries. */
  source_advice?: { text: string; publisher: string; record_id: number; url: string; plain?: string | null } | null;
  guidance?: Guidance | null;
  impact?: Impact;
  organisation_history?: OrganisationHistory | null;
  related?: RelatedIncident[];
  organisation_country?: { code: string; name: string } | null;
};

export type VerdictLevel = "act_now" | "worth_checking" | "no_action" | "not_enough_known";

/** One plain verdict for a customer of the affected organisation in general, never about the
 * reader (contract section 9). */
export type Verdict = {
  level: VerdictLevel;
  label: string;
  reason: string;
  ai_assisted: boolean;
  /** Always shown with the verdict. */
  caution: string;
  basis: { kind: string; value: string; label: string; evidence: string; record_id: number | null; publisher: string | null }[];
  floor: VerdictLevel | null;
  generated_at: string;
  model: string | null;
};

export type GuidanceStep = {
  /** Stable across regeneration: progress is kept by it. */
  id: string;
  title: string;
  detail: string;
  why: string;
  /** Rough, in words: "2 minutes", "No time now". */
  effort: string;
  source_url: string;
  source_name?: string;
  /** Signed-in readers who ticked it on this incident: a count only. */
  done_by?: number;
  /** "note": something to know or not to do, shown without a tick box (claude/regroup-rebuild). */
  kind?: "action" | "note";
};

/** Whether a step is a note rather than something to tick: the API's `kind` when it sends one,
 * else its old sign, an effort of "No time now" or "None". */
export const isNote = (step: { kind?: string; effort: string }) =>
  step.kind ? step.kind === "note" : /^(no time|none)/i.test(step.effort);

/** General guidance for this kind of incident, from a playbook (contract section 3). */
export type Guidance = {
  kind: "general";
  ai_assisted: boolean;
  /** False while the playbook is a draft; the API serves drafts only outside production. */
  reviewed: boolean;
  reviewer: string | null;
  /** Always shown with the steps. */
  caution: string;
  playbook: { id: string; title: string };
  steps: GuidanceStep[];
  generated_at: string;
  model: string | null;
};

export type Progress = { done: string[]; done_count: number; total: number; handled: boolean };

type Evidenced = { evidence: string | null; record_id: number | null; publisher: string | null };

export type Impact = {
  data_types: ({ id: string; label: string } & Evidenced)[];
  audience: { value: string; label: string } & Evidenced;
  customer_data: { value: "yes" | "no" | "not_stated"; label: string } & Evidenced;
};

export type IncidentBrief = {
  id: number;
  headline: string;
  published_at: string;
  event_type: string;
  event_type_label: string;
};

export type OrganisationHistory = {
  organisation: { name: string; key: string | null };
  /** Other incidents in our data, at any date. */
  count: number;
  recent: IncidentBrief[];
};

export type RelatedIncident = IncidentBrief & { shared: { kind: "product" | "cve" | "threat_actor"; value: string } };

export const REACTION_KINDS = ["useful", "not_useful", "thanks", "surprised", "angry", "done"] as const;
export type ReactionKind = (typeof REACTION_KINDS)[number];
export type Reactions = Record<ReactionKind, number>;

export type PublisherImage = {
  url: string;
  publisher: string;
};

/** The confidence formula's numbers as the API's code uses them. */
export type Scoring = {
  claim_only: number;
  one_outlet: number;
  per_extra_outlet: number;
  press_cap: number;
  official: number;
  official_and_press: number;
  disputed: number;
  sources: { name: string; tier: SourceHealth["tier"]; weight: number }[];
  /** Trending's recency decay (#10). */
  trending: { window_hours: number; half_life_hours: number };
};

export type Tab = {
  id: string;
  label: string;
};

export type EventPage = {
  events: FeedEvent[];
  next_cursor: string | null;
};

/** One value a search filter accepts, with its reader-facing label (GET /v1/filters). */
export type FilterOption = { id: string; label: string };

export type SearchFilters = {
  tabs: FilterOption[];
  categories: FilterOption[];
  sources: FilterOption[];
  statuses: FilterOption[];
};

/** A search as the URL and the API both spell it: every key optional, empty means "any". */
export type SearchQuery = {
  q?: string;
  /** A theme's list (the API's tab), so search filters by the menu's own themes. */
  tab?: string;
  category?: string;
  source?: string;
  status?: string;
  from?: string;
  to?: string;
  cursor?: string;
};

export const SEARCH_KEYS = ["q", "tab", "category", "source", "status", "from", "to"] as const;

/** Thrown when the API refuses a search's values (a hand-edited URL, say): HTTP 400 or 422. */
export class RefusedSearch extends Error {}

export type IngestionState = "starting" | "live" | "degraded" | "down";
export type SourceState = "pending" | "ok" | "failing" | "stale";

export type SourceHealth = {
  id: string;
  name: string;
  tier: "official" | "press" | "attacker_claim";
  interval_seconds: number;
  state: SourceState;
  last_attempt_at: string | null;
  last_success_at: string | null;
  consecutive_failures: number;
};

export type IngestionStatus = {
  status: IngestionState;
  last_success_at: string | null;
  sources: SourceHealth[];
};

/** Widget figures (#15). Spike months are decided by the API's `spike_rule`. */
export type KevMonth = {
  month: string;
  count: number;
  spike: boolean;
  notable: {
    cve: string;
    title: string;
    organization: string;
    people_use: boolean;
    ransomware: boolean;
  }[];
};

export type ExploitedByMonth = {
  months: KevMonth[];
  spike_rule: string;
  /** #22: "cisa_date_added": a month counts the flaws CISA added to its catalog that month. */
  date_basis: string;
  date_basis_label: string;
  catalog: {
    version: string | null;
    declared_count: number | null;
    entries: number;
    fetched_at: string;
  } | null;
};

export type RecentlyExploited = {
  items: { cve: string; product: string; logo_key: string | null; added_on: string }[];
};

export type MostReported = {
  window_days: number;
  items: {
    name: string;
    key: string | null;
    logo_key: string | null;
    /** Its web address for the logo service (#20). */
    domain?: string | null;
    count: number;
  }[];
  /** What is counted, in one sentence (#21). */
  rule?: string;
};

/** One incident as the globe and calendar list it (#18). */
export type IncidentRef = {
  /** The event id; sample data on /preview uses ids that have no page. */
  id: number | string;
  name: string;
  published_at: string;
};

/** GET /v1/places: the log's incidents in a period by where the affected organisation is based
 * (never where an attack came from); the rest counted as not placed. */
export type Places = {
  days: number;
  since: string;
  until: string;
  total: number;
  places: {
    country: string;
    name: string;
    lat: number;
    lon: number;
    count: number;
    incidents: IncidentRef[];
  }[];
  unplaced: number;
  unplaced_incidents: IncidentRef[];
  /** What is counted, in one sentence (#21: only organisations actually hit). */
  rule?: string;
};

/** GET /v1/days: the log's incidents per UTC day of first publication, oldest first. */
export type Days = {
  first_tracked_day: string | null;
  days: { date: string; tracked: boolean; count: number; incidents: IncidentRef[] }[];
  /** What is counted, in one sentence (#21: only organisations actually hit). */
  rule?: string;
};

export async function getPlaces(days = 30): Promise<Places> {
  const url = new URL("/v1/places", API_URL);
  url.searchParams.set("days", String(days));
  return getJson(url);
}

export async function getDays(days = 91): Promise<Days> {
  const url = new URL("/v1/days", API_URL);
  url.searchParams.set("days", String(days));
  return getJson(url);
}

/** The most events one request may ask for (the API's storage.MAX_PAGE_SIZE). */
export const MAX_PAGE_SIZE = 100;

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000";

/** Thrown when the API's rate limit refuses a request (HTTP 429). */
export class RateLimited extends Error {
  constructor(readonly retryAfter: string | null) {
    super("rate limited");
  }
}

/**
 * Headers for every API request. WEB_SERVER_TOKEN proves the request comes from this server, so
 * the API counts page renders against the web server's own budget and, when ``reader`` is given
 * (lib/reader.ts), against that reader's. Server-side only: the token never reaches a browser.
 */
function apiHeaders(reader?: string | null): Record<string, string> {
  const token = process.env.WEB_SERVER_TOKEN;
  if (!token) return {};
  return reader
    ? { "x-compromised-web": token, "x-compromised-client": reader }
    : { "x-compromised-web": token };
}

function refusedForRate(response: Response) {
  if (response.status === 429) throw new RateLimited(response.headers.get("retry-after"));
}

export async function getStatus(): Promise<IngestionStatus> {
  return getJson(new URL("/v1/status", API_URL));
}

export async function listEvents(
  tab: string,
  cursor?: string,
  limit?: number,
  reader?: string | null,
): Promise<EventPage> {
  const url = new URL("/v1/events", API_URL);
  url.searchParams.set("tab", tab);
  if (cursor) url.searchParams.set("cursor", cursor);
  if (limit) url.searchParams.set("limit", String(limit));
  return getJson(url, reader);
}

/** Every stored incident, attacker claims included, newest first (GET /v1/incidents,
 * docs/api-incident-substance.md section 15). Null while the API does not have the route yet
 * (HTTP 404), so a caller can fall back to the feed. */
export async function listIncidents(cursor?: string, limit?: number): Promise<EventPage | null> {
  const url = new URL("/v1/incidents", API_URL);
  if (cursor) url.searchParams.set("cursor", cursor);
  if (limit) url.searchParams.set("limit", String(limit));
  const response = await fetch(url, { cache: "no-store", headers: apiHeaders(null) });
  refusedForRate(response);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`${url.pathname} request failed: HTTP ${response.status}`);
  return response.json();
}

/** Published events matching the query and filters, newest first (GET /v1/search). */
export async function searchEvents(query: SearchQuery): Promise<EventPage> {
  const url = new URL("/v1/search", API_URL);
  for (const [key, value] of Object.entries(query)) {
    if (value) url.searchParams.set(key, value);
  }
  const response = await fetch(url, { cache: "no-store", headers: apiHeaders() });
  if (response.status === 400 || response.status === 422) throw new RefusedSearch();
  if (!response.ok) throw new Error(`/v1/search request failed: HTTP ${response.status}`);
  return response.json();
}

export async function getFilters(): Promise<SearchFilters> {
  return getJson(new URL("/v1/filters", API_URL));
}

/**
 * One event by id, or null when there is none. Ids are stable; the old id of an event that
 * regrouping deleted is followed (the API redirects) to the event that took its story, so the
 * caller compares the returned id with the one it asked for.
 */
export const getEvent = cache(async (id: string): Promise<EventDetail | null> => {
  if (!isEventId(id)) return null;
  const url = new URL(`/v1/events/${id}`, API_URL);
  const response = await fetch(url, { cache: "no-store", headers: apiHeaders() });
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`${url.pathname} request failed: HTTP ${response.status}`);
  }
  return response.json();
});

export type EventLookup =
  | { kind: "found" }
  | { kind: "missing" }
  | { kind: "moved"; id: string }
  /** The API could not be asked; the page itself shows that it could not load. */
  | { kind: "unknown" };

/** Whether an event address leads anywhere, without reading the event (for Proxy). */
export async function lookUpEvent(id: string): Promise<EventLookup> {
  if (!isEventId(id)) return { kind: "missing" };
  try {
    const response = await fetch(new URL(`/v1/events/${id}`, API_URL), {
      cache: "no-store",
      redirect: "manual",
      headers: apiHeaders(),
    });
    // Read, not cancelled: a cancelled body never settles inside Next.js's Proxy.
    await response.arrayBuffer();
    if (response.status === 404) return { kind: "missing" };
    const moved = response.headers.get("location")?.match(/^\/v1\/events\/(\d+)$/);
    if (response.status === 308 && moved) return { kind: "moved", id: moved[1] };
    return response.ok ? { kind: "found" } : { kind: "unknown" };
  } catch {
    return { kind: "unknown" };
  }
}

/** Event ids are positive integers that fit the database's bigint. */
function isEventId(id: string): boolean {
  return /^[1-9]\d{0,17}$/.test(id);
}

export async function getScoring(): Promise<Scoring> {
  return getJson(new URL("/v1/scoring", API_URL));
}

export async function listTabs(): Promise<Tab[]> {
  return getJson(new URL("/v1/tabs", API_URL));
}

export async function getExploitedByMonth(): Promise<ExploitedByMonth> {
  return getJson(new URL("/v1/widgets/exploited-by-month", API_URL));
}

export async function getRecentlyExploited(): Promise<RecentlyExploited> {
  return getJson(new URL("/v1/widgets/recently-exploited", API_URL));
}

export async function getMostReported(days?: 7 | 30 | 90): Promise<MostReported> {
  const url = new URL("/v1/widgets/most-reported", API_URL);
  if (days) url.searchParams.set("days", String(days));
  return getJson(url);
}

async function getJson<T>(url: URL, reader?: string | null): Promise<T> {
  const response = await fetch(url, { cache: "no-store", headers: apiHeaders(reader) });
  refusedForRate(response);
  if (!response.ok) {
    throw new Error(`${url.pathname} request failed: HTTP ${response.status}`);
  }
  return response.json();
}

// --- Lookup (#12) --------------------------------------------------------------------------------

/** What a typed name matched: a catalog entry (key set) or an organization the events name. */
export type LookupMatch = { key: string | null; name: string; logo_key: string | null };

export type LookupAnswer = {
  window_days: number;
  results: { name: string; match: LookupMatch | null; events: FeedEvent[] }[];
};

/** A catalog entry for the lookup's suggestions, which the browser filters itself. */
export type CatalogName = {
  /** Never null since 2026-12-03; "log:<slug>" (with from_incidents) for an organisation known only
   * from the incident log, which is added by name, not by this key. */
  key: string | null;
  name: string;
  aliases: string[];
  logo_key: string | null;
  /** The web address its logo is asked for by; null when not known (always for from_incidents). */
  domain?: string | null;
  /** The catalog part is ordered people use first (docs/api-incident-substance.md). */
  people_use?: boolean;
  from_incidents?: boolean;
};

/** Thrown when the API refuses a lookup's names (too many, too long, empty): HTTP 422. */
export class RefusedLookup extends Error {}

/** Each name's events from the last 90 days. The names go in the body (POST), never the URL,
 * and the answer is never cached. */
export async function lookUpNames(
  names: string[],
  reader?: string | null,
): Promise<LookupAnswer> {
  const response = await fetch(new URL("/v1/lookup", API_URL), {
    method: "POST",
    headers: { "content-type": "application/json", ...apiHeaders(reader) },
    body: JSON.stringify({ names }),
    cache: "no-store",
  });
  refusedForRate(response);
  if (response.status === 422) throw new RefusedLookup();
  if (!response.ok) throw new Error(`/v1/lookup request failed: HTTP ${response.status}`);
  return response.json();
}

/** The reasons a reader can give when reporting a problem with an incident (#23). */
export const REPORT_REASONS = {
  wrong_organisation: "It names the wrong organisation",
  wrong_details: "A detail is wrong",
  duplicate: "It repeats another incident",
  not_an_incident: "It is not a security incident",
  other: "Something else",
} as const;
export type ReportReason = keyof typeof REPORT_REASONS;

/** Sends a reader's report about an incident; nothing about the reader goes with it. */
export async function sendReport(
  report: { event_id: number; reason: ReportReason; note?: string },
  reader?: string | null,
): Promise<"stored" | "refused" | "unknown"> {
  const response = await fetch(new URL("/v1/reports", API_URL), {
    method: "POST",
    headers: { "content-type": "application/json", ...apiHeaders(reader) },
    body: JSON.stringify(report),
    cache: "no-store",
  });
  refusedForRate(response);
  if (response.status === 201) return "stored";
  if (response.status === 404) return "unknown";
  if (response.status === 422) return "refused";
  throw new Error(`/v1/reports request failed: HTTP ${response.status}`);
}

export async function getCatalogNames(): Promise<{ names: CatalogName[] }> {
  return getJson(new URL("/v1/lookup/names", API_URL));
}
