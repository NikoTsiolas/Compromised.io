// The lookup page's shapes (#12), shared by its route handlers and the browser. The limits match
// the API's (MAX_LOOKUP_NAMES, MAX_NAME_LENGTH), so the page refuses what the API would.
import type { FeedItem } from "@/lib/feed";

export const MAX_NAMES = 20;
export const MAX_NAME_LENGTH = 100;

export type LookupGroup = {
  /** As the reader typed it, tidied. */
  name: string;
  /** The catalog's or the events' name for it; null when nothing we know matches. */
  matched: string | null;
  items: FeedItem[];
};

export type LookupResult = { windowDays: number; groups: LookupGroup[] };

/** A suggestion: the catalog's name and the other names it is known by. */
export type Suggestion = { name: string; aliases: string[] };
