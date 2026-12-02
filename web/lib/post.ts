// What a post says, in one place (#23). Every post, everywhere, answers the same four questions in
// the same order, in plain words: what happened, who is affected, how sure we are, what to do.
// Every component that shows an incident reads them from here, so when #22 sends a `headline`,
// roles (victim, product, vendor, reporter) and event types, only this file changes.
import type { FeedItem } from "@/lib/feed";
import { categoryLabel } from "@/lib/feed";

export type Answer = {
  /** The event itself, in a line (the event's title until #22 sends `headline`). */
  headline: string;
  /** What happened, in one or two plain sentences; null when no source says more. */
  what: { text: string; ai: boolean } | null;
  /** Who is affected, in words: the organisation and, for a product, its maker. */
  who: string | null;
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
      : item.excerpt
        ? { text: item.excerpt, ai: false }
        : null;
  const who = item.organization
    ? item.vendor && item.vendor !== item.organization
      ? `${item.organization}, made by ${item.vendor}`
      : item.organization
    : null;
  const sure = item.trust
    ? {
        words: item.trust.label,
        claimed: item.trust.status === "claimed",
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
    sure,
    todo,
    kind: item.categoryName ?? (item.category ? categoryLabel(item.category) : null),
  };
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
