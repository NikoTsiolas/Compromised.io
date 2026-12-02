// Reading the API's lists together (#19, #23): every event the page holds, once each, and
// whether an organisation was itself hit (#21), which decides what counts as an incident on the
// first page. (The incident log's filters that lived here became the menu's places in #23.)
import type { FeedItem } from "@/lib/feed";

/** An organisation was itself hit (#21); the sample, which has no flag, goes by its tabs. */
export const wasHit = (i: FeedItem) =>
  i.hit ?? (i.tabs ?? []).some((t) => t === "breaches" || t === "ransomware");

/** Every item the page holds, once each: its own list first, then each kind's list. */
export function pool(items: FeedItem[], views?: Record<string, FeedItem[]>): FeedItem[] {
  const seen = new Map<string, FeedItem>();
  for (const i of [...items, ...Object.values(views ?? {}).flat()]) {
    if (!seen.has(i.id)) seen.set(i.id, i);
  }
  return [...seen.values()];
}
