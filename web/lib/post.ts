// What a post says, in one place (#23). Every post, everywhere, answers the same four questions in
// the same order, in plain words: what happened, who is affected, how sure we are, what to do.
// Every component that shows an incident reads them from here. Since #22 the headline is the
// publisher's own, "who" comes only from the roles' victims (an organisation a source's words or
// fields say was hit), and the kind is the event type: no post says an organisation was breached
// unless a source does.
import type { FeedItem } from "@/lib/feed";
import { categoryLabel } from "@/lib/feed";

export type Answer = {
  /** The event itself, in a line: the earliest publisher's own headline (#22). */
  headline: string;
  /** What happened, in one or two plain sentences; null when no source says more. */
  what: { text: string; ai: boolean } | null;
  /** Who was hit, in words: the victims the roles name (#22), never a reporter, a vendor or a
   * name merely mentioned. An attacker's claim says the attackers named them. null: no one. */
  who: string | null;
  /** The software or service involved, when no one is named as hit ("Windows, made by
   * Microsoft"): a product is affected, not breached. */
  involves: string | null;
  /** How sure we are, in the API's own trust wording; never a bare number on a post. */
  sure: { words: string; claimed: boolean; disputed: boolean } | null;
  /**
   * What to do. "source": a source's own advice, quoted as such. "guidance": general guidance
   * (another ticket will write it, once per incident, from reviewed standard steps), always
   * labelled as AI-assisted and to be checked. null: neither yet.
   */
  todo: { kind: "source" | "guidance"; text: string } | null;
  /** What kind of incident, in plain words ("Data breach", "Security flaw"). */
  kind: string | null;
};

export function answer(item: FeedItem): Answer {
  const what = item.release
    ? { text: item.release.summary, ai: false }
    : item.summary
      ? { text: item.summary, ai: true }
      : item.plainSummary
        ? { text: item.plainSummary, ai: false }
        : item.excerpt
        ? { text: tidyExcerpt(item.excerpt), ai: false }
        : null;
  const claimed = item.trust?.status === "claimed";
  const victims = (item.victims ?? []).map((v) => v.name);
  const who = victims.length ? `${list(victims)}${claimed ? " (named by the attackers)" : ""}` : null;
  const product = item.products?.[0];
  const maker = item.vendors?.find((v) => v !== product);
  const involves = !who && product ? (maker ? `${product}, made by ${maker}` : product) : null;
  const sure = item.trust
    ? {
        words: item.trust.label,
        claimed,
        disputed: item.trust.status === "disputed",
      }
    : null;
  const todo = item.actionLine
    ? { kind: "source" as const, text: item.actionLine }
    : item.guidance
      ? { kind: "guidance" as const, text: item.guidance }
      : null;
  return {
    headline: item.headline,
    what,
    who,
    involves,
    sure,
    todo,
    kind: plainKind(item.eventType ?? item.categoryName ?? (item.category ? categoryLabel(item.category) : null)),
  };
}

/** Words in a publisher's excerpt that are page furniture, not the story. */
const HEADING = /^(?:introduction|overview|summary|executive summary|background|key takeaways|tl;dr)\b[:.]?\s+/i;
const NAME = "[A-Z][\\p{L}'’-]+(?:\\s+[A-Z]\\.)?\\s+[A-Z][\\p{L}'’-]+";
const BYLINE_THEN_HEADING = /^(?:written by|authors?|by)\s*:\s*.{1,160}?\s(?=(?:introduction|overview|summary|executive summary|background|key takeaways)\b)/i;
const BYLINE = new RegExp(`^(?:[Ww]ritten [Bb]y|[Aa]uthors?|[Bb]y)\\s*:\\s*${NAME}(?:\\s*(?:,|and|&)\\s*${NAME}){0,5}\\s+`, "u");

/**
 * A publisher's excerpt without the byline and section heading their feed puts first ("Written
 * by: Tyler McLellan, Austin Larsen Introduction Google Threat Intelligence…" reads as the
 * story's opening words). Trimmed here, where it is shown; the summary step should drop them
 * before they are stored. Only a byline with its colon is cut, so "By Tuesday, attackers…" stays.
 */
export function tidyExcerpt(text: string): string {
  let t = text.trim();
  t = BYLINE_THEN_HEADING.test(t) ? t.replace(BYLINE_THEN_HEADING, "") : t.replace(BYLINE, "");
  t = t.replace(HEADING, "");
  return t.trim() || text.trim();
}

/** "A", "A and B", "A, B and C". */
function list(names: string[]): string {
  return names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** The label a reader sees over general guidance, and the caution that always goes with it. */
export const GUIDANCE_LABEL = "General guidance";
export const GUIDANCE_CAUTION =
  "AI-assisted general advice for this kind of incident, not from a source. Check it before you act on it.";

/** The picture a post shows: the earliest report's own photo; an attacker claim never shows one
 * (a tracker's images are leak-site screenshots). */
export function photoOf(item: FeedItem) {
  if (item.trust?.status === "claimed") return null;
  const source = item.sources.find((s) => s.image && !s.claim);
  return source?.image ?? (item.image && !item.sources.some((s) => s.claim) ? item.image : null);
}

/** Whether the event's organisation is one the roles say was hit, or the product or its maker
 * (#22): only then may a picture tile or the text wear its logo. A reporter (Okta describing
 * research) never does: a large logo reads as "this company was hit". Items with no roles (the
 * labelled sample preview) keep the organisation as before. */
export function organisationInvolved(item: FeedItem): boolean {
  const org = item.organization;
  if (!org) return false;
  if (item.victims === undefined) return true;
  const same = (n: string) => n.localeCompare(org, undefined, { sensitivity: "base" }) === 0;
  return [...item.victims.map((v) => v.name), ...(item.products ?? []), ...(item.vendors ?? [])].some(same);
}

/** The API's labels for a kind of event, in the words a reader uses (round 3 audit: "Exploitation
 * in the wild" and "Patch release" were jargon). */
const PLAIN_KIND: Record<string, string> = {
  "Exploitation in the wild": "Flaw being used in attacks",
  "Patch release": "Update released",
  "Vulnerability disclosure": "Flaw reported",
};
export function plainKind(kind: string | null): string | null {
  return kind ? (PLAIN_KIND[kind] ?? kind) : null;
}
