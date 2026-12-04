// Search results as compact rows (baseline audit, 2026-12-02, #7: each result was a full feed card
// with an 880x590 picture, one result per screen). A small picture, the publisher's headline, the
// verdict, what kind and who, and how sure with the date: the Latest row's shape, wide enough to
// scan ten at a glance. The headline links to the incident.
import Link from "next/link";

import { ItemDate } from "@/components/feed/item-date";
import { LocalTime } from "@/components/feed/local-time";
import { VerdictTag } from "@/components/incident/verdict-tag";
import { PostPicture } from "@/components/posts/post-picture";
import { eventPath, hasEventPage } from "@/lib/event";
import type { FeedItem } from "@/lib/feed";
import { answer } from "@/lib/post";

export function SearchResults({ items }: { items: FeedItem[] }) {
  return (
    <ol className="mt-2 flex flex-col" data-slot="search-results">
      {items.map((item) => {
        const a = answer(item);
        const href = hasEventPage(item.id) ? eventPath(item.id) : undefined;
        return (
          <li key={item.id} className="border-b border-rule last:border-b-0">
            <article
              aria-labelledby={`search-${item.id}-headline`}
              className="relative grid grid-cols-[96px_minmax(0,1fr)] items-start gap-x-4 py-4 sm:grid-cols-[144px_minmax(0,1fr)] sm:gap-x-6"
              data-slot="search-result"
            >
              <PostPicture item={item} size="small" className="aspect-[16/10] rounded-[10px]" />
              <div className="flex min-w-0 flex-col gap-1.5">
                <h3 id={`search-${item.id}-headline`} className="text-[1rem] leading-[1.375rem] font-semibold text-ink sm:text-[1.0625rem] sm:leading-[1.4375rem]" data-slot="result-headline">
                  {href ? (
                    <Link href={href} className="after:absolute after:inset-0 hover:underline hover:decoration-1 hover:underline-offset-4">
                      {a.headline}
                    </Link>
                  ) : (
                    a.headline
                  )}
                </h3>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  {item.verdict && <VerdictTag level={item.verdict.level} label={item.verdict.label} />}
                  <span className="text-[0.8125rem] leading-[1.125rem] text-ink-3" data-slot="kind">
                    {[a.kind, a.who ?? a.involves].filter(Boolean).join(" · ")}
                  </span>
                </div>
                <p className="text-[0.8125rem] leading-[1.125rem] text-ink-3">
                  {a.sure && (
                    <span className={a.sure.claimed ? "font-medium text-red-ink" : "font-medium text-ink"} data-slot="sure">
                      {a.sure.words}
                    </span>
                  )}
                  {a.sure ? " · " : ""}
                  <ItemDate iso={item.publishedAt} listed={item.dateKind === "listed"} style="day" />
                </p>
              </div>
            </article>
          </li>
        );
      })}
    </ol>
  );
}
