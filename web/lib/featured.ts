// Which incident leads the first page (#23). The rule, until accounts exist: among incidents in
// which an organisation was itself hit, reported in the 48 hours before the newest one, the one
// most independent sources reported (the most confirmed, so the safest to lead with), preferring
// one with a picture, then the newest; with none in that window, the newest such incident.
//
// The seam for #24 (accounts): pass the reader's services and the featured incident becomes the
// most serious one touching them, falling back to this rule when none does.
import type { FeedItem } from "@/lib/feed";
import { photoOf } from "@/lib/post";
import { wasHit } from "@/lib/sifting";

const WINDOW_MS = 48 * 3_600_000;

export function chooseFeatured(items: FeedItem[], reader?: { services: string[] }): FeedItem | null {
  const hit = items.filter((i) => wasHit(i) && (i.tabs ?? ["all"]).includes("all"));
  const pool = reader?.services.length
    ? hit.filter((i) =>
        reader.services.some((s) => [i.organization, i.vendor].some((o) => o?.toLowerCase() === s.toLowerCase())),
      )
    : [];
  const from = pool.length ? pool : hit;
  if (from.length === 0) return items[0] ?? null;
  const newest = Math.max(...from.map((i) => Date.parse(i.publishedAt)));
  const recent = from.filter((i) => newest - Date.parse(i.publishedAt) <= WINDOW_MS);
  const ranked = [...(recent.length ? recent : from)].sort(
    (a, b) =>
      b.sources.length - a.sources.length ||
      Number(Boolean(photoOf(b))) - Number(Boolean(photoOf(a))) ||
      Date.parse(b.publishedAt) - Date.parse(a.publishedAt),
  );
  return ranked[0];
}
