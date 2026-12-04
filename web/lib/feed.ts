// What a feed row shows, independent of where the values come from (the API, or the clearly
// labelled sample data on /preview). `undefined` means "this field does not exist yet" and is
// rendered as a quiet empty state; `null` means "looked for and not known".
import type { EventDetail, FeedEvent, PublisherImage, Reactions, Trust, VerdictLevel, VerificationStatus } from "@/lib/api";

export type { PublisherImage, Trust, VerificationStatus };

/**
 * A company's logo, drawn through components/feed/logo-mark.tsx wherever a logo appears. In order
 * of preference: `brand`, Brandfetch's images (#20), hotlinked by the reader's browser; `path`, a
 * Simple Icons path on a 24x24 grid; and, when neither draws, the caller's lettermark.
 */
export type Logo = {
  title: string;
  path?: string;
  brand?: {
    /** The brand's square icon, for the round mark. */
    mark: string;
    /** Its full logo in the light version, for the picture tile's dark ground. Absent from a
     *  compact logo (a long list's), which carries only `mark`. */
    onDark?: string;
    /** Its full logo in the dark version, for a post's light tile (#23). */
    onLight?: string;
    /** Its square icon at the tile's size: the tile's second choice, for a brand that has no
     *  light version of its full logo (an icon carries its own ground, so it reads on dark). */
    tileIcon?: string;
  };
};

export type FeedSource = {
  publisher: string;
  url: string;
  headline: string;
  publishedAt: string;
  /** The publisher's own excerpt for this report (#19). */
  excerpt?: string;
  /** This source's own picture; attacker claims never carry one. */
  image?: PublisherImage | null;
  /** An attacker claim (from a claims tracker), not a news or official report. */
  claim?: boolean;
};

export type FeedItem = {
  id: string;
  /** The incident's headline (#22): the earliest publisher's own words. */
  headline: string;
  /** Organisations a source's own words or fields say were hit (#22), with that evidence. Empty
   * when no source says so: a post then names no one as breached. */
  victims?: { name: string; key?: string | null; publisher: string | null; evidence: string; field: string | null }[];
  /** The software or service involved, and who maintains it (#22): never "hit". */
  products?: string[];
  vendors?: string[];
  /** What kind of event it is, in plain words (#22: "Data breach", "Research"). */
  eventType?: string;
  /** The event type's own id ("breach", "research"), for the no-picture tile's motif. */
  eventTypeKey?: string;
  /** False for research, announcements, legal or policy news and commentary (#22). */
  isIncident?: boolean;
  /** The earliest source's article: the headline links here. */
  url: string;
  publisher: string;
  publishedAt: string;
  /** The publisher's own short excerpt, shown until a plain-language summary exists. */
  excerpt?: string;
  organization?: string | null;
  /** The organisation's catalog key, to match it against a reader's services. */
  organizationKey?: string | null;
  /** The organization's vendor when it is a product ("Microsoft" for Windows). */
  vendor?: string | null;
  summary?: string | null;
  category?: string | null;
  /** The API's plain-language name for the category, when it sends one. */
  categoryName?: string;
  logoKey?: string | null;
  /** The organisation's web address, for the logo service (#20); from the catalog. */
  domain?: string | null;
  /** Filled on the server (lib/logos.ts); null when nothing can draw a logo, or for an attacker
   *  claim nobody else reported, which never wears the company's brand. */
  logo?: Logo | null;
  /** Loaded by the browser straight from the publisher, with credit; never by our server. */
  image?: PublisherImage | null;
  /** The API's label, score and source names, shown together and as sent. */
  trust?: Trust | null;
  sources: FeedSource[];
  cves?: string[];
  attackVector?: string | null;
  threatActors?: string[];
  actionLine?: string | null;
  /** Under active attack right now: earns the red LIVE kicker. */
  live?: boolean;
  /** False when the event is in no feed tab (search finds it anyway and says so). */
  inFeed?: boolean;
  /** The feed tabs the event is in (the API's scope rules); the log's sidebar sifts by them. */
  tabs?: string[];
  /** A press or official source says the incident is being investigated (#19). */
  investigating?: boolean;
  /** A vendor's release of several flaws on one day, with its one-line summary (#21). */
  release?: { kind: "patch_release" | "exploited_list"; summary: string } | null;
  /** The organisation was itself hit (#21): what the Incidents view lists. */
  hit?: boolean;
  /** General guidance for what to do when no source says (#23 designs its slot; another
   * ticket writes it, once per incident, labelled as AI-assisted). Not sent by the API yet. */
  guidance?: string | null;
  /** The verdict's level and label for a customer of the organisation (v1 layouts, #29); null
   * for non-incidents or before it is assessed. */
  verdict?: { level: VerdictLevel; label: string } | null;
  /** Real page views. */
  views?: number;
  /** Real reaction counts, as the API sends them (absent before the API counts any). */
  reactions?: Reactions;
  /** Why a reader's feed holds it: the reader's services it touches (signed-in feed, or the
   * signed-out feed for the services kept in this browser). */
  because?: { name: string; key: string | null; role: string }[];
  /** The first general step, for a card. */
  firstStep?: string | null;
  /** A plain sentence written by fixed rules (CISA catalog entries), never labelled AI. */
  plainSummary?: string | null;
  /** "listed": the date is when CISA listed it. */
  dateKind?: "listed" | "reported";
};

export function toFeedItem(event: FeedEvent | EventDetail): FeedItem {
  const [first] = event.sources;
  return {
    id: String(event.id),
    headline: event.headline ?? event.title,
    victims: event.roles?.victims.map((v) => ({
      name: v.name,
      key: v.key,
      publisher: v.publisher,
      evidence: v.evidence,
      field: v.field,
    })),
    products: event.roles?.products.map((p) => p.name),
    vendors: event.roles?.vendors.map((v) => v.name),
    eventType: event.event_type_label,
    eventTypeKey: event.event_type,
    isIncident: event.is_incident,
    url: first?.url ?? "",
    publisher: first?.publisher ?? "",
    publishedAt: event.published_at,
    excerpt: first?.excerpt || undefined,
    organization:
      event.affected_organization === "unknown" ? null : event.affected_organization,
    organizationKey: event.organization_key ?? null,
    vendor: event.organization_vendor ?? null,
    summary: event.summary,
    plainSummary: event.plain_summary ?? null,
    category: event.category,
    categoryName: event.category_label,
    logoKey: event.logo_key,
    domain: event.organization_domain ?? null,
    image: event.image ?? null,
    // Shown exactly as the API sends it: its label, score and source names (#7).
    trust: event.trust,
    sources: event.sources.map((s) => ({
      publisher: s.publisher,
      url: s.url,
      headline: s.headline,
      publishedAt: s.published_at,
      excerpt: s.excerpt || undefined,
      image: s.claim ? null : (s.image ?? null),
      claim: s.claim ?? false,
    })),
    cves: event.cves,
    attackVector: event.attack_vector,
    threatActors: event.threat_actors,
    // the plain version a reader can act on (CISA entries); the source's own words otherwise
    actionLine: event.action_plain ?? event.action_line,
    inFeed: event.tabs.length > 0,
    tabs: event.tabs,
    hit: event.organization_hit,
    investigating: event.investigating ?? false,
    release: event.release ?? null,
    verdict: event.verdict ? { level: event.verdict.level, label: event.verdict.label } : null,
    views: event.views ?? 0,
    reactions: event.reactions,
    firstStep: event.first_step?.title ?? null,
    dateKind: event.date_kind,
    because: (event as FeedEvent & { because?: { name: string; key: string | null; role: string }[] }).because?.map((b) => ({
      name: b.name,
      key: b.key,
      role: b.role,
    })),
  };
}

/** Section tabs come from the API (GET /v1/tabs); this is the fallback label for "all". */
export const DEFAULT_TAB = "all";

/** Plain-language category names for the row kicker. Unknown values are shown as given. */
const CATEGORY_LABELS: Record<string, string> = {
  breach: "Data breach",
  ransomware: "Ransomware",
  exploited_vulnerability: "Under attack",
  vulnerability: "Security flaw",
  malware: "Malware",
  phishing: "Phishing",
  research: "Research",
};

export function categoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? category.replaceAll("_", " ");
}
