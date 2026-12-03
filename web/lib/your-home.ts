// What Home shows a returning reader (v1 layouts, #29, mock A): the incident among their services
// that most needs them, and its steps. Server-side only (it reads the API).
import { accountApi } from "@/lib/account";
import { getEvent, type EventDetail } from "@/lib/api";
import type { FeedItem } from "@/lib/feed";

const URGENCY = { act_now: 0, worth_checking: 1 } as const;

/** The incident Home leads with: one whose steps the reader has started and not finished first
 * (round 1 audits: Home's "Next" picked an untouched incident over a started one), else the newest
 * with a verdict that asks something of its customers; none when nothing among the reader's
 * services does. Never an incident only "not enough known" about, unless the reader started it. */
export function pickLead(items: FeedItem[], started: ReadonlySet<string> = new Set()): FeedItem | undefined {
  const rank = (i: FeedItem) => URGENCY[i.verdict?.level as keyof typeof URGENCY] ?? 2;
  const begun = items
    .filter((i) => started.has(i.id))
    .sort((a, b) => rank(a) - rank(b) || Date.parse(b.publishedAt) - Date.parse(a.publishedAt))[0];
  if (begun) return begun;
  const asking = items.filter((i) => i.verdict && i.verdict.level in URGENCY);
  return asking.sort(
    (a, b) =>
      URGENCY[a.verdict!.level as keyof typeof URGENCY] - URGENCY[b.verdict!.level as keyof typeof URGENCY] ||
      Date.parse(b.publishedAt) - Date.parse(a.publishedAt),
  )[0];
}

export type LeadSteps = {
  id: string;
  steps: { id: string; title: string; effort: string; doneBy: number }[];
  /** The signed-in reader's ticked steps; null signed out (the browser keeps its own). */
  done: string[] | null;
};

/** The lead incident's general steps, and for a signed-in reader which they have ticked. */
export async function leadSteps(id: string, session: string | null): Promise<LeadSteps | null> {
  let detail: EventDetail | null = null;
  if (session) {
    const answer = await accountApi(`/v1/events/${id}`, { session }).catch(() => null);
    if (answer?.status === 200) detail = answer.body as EventDetail;
  }
  detail ??= await getEvent(id).catch(() => null);
  if (!detail?.guidance) return null;
  return {
    id,
    steps: detail.guidance.steps.map((s) => ({ id: s.id, title: s.title, effort: s.effort, doneBy: s.done_by ?? 0 })),
    done: session ? (detail.progress?.done ?? []) : null,
  };
}
