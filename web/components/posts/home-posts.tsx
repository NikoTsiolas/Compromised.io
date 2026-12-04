// The first page's three kinds of post (#23), after the owner's reference (the Essos blog layout:
// one large featured post with its headline over the picture's lower part, a Latest column of
// small picture-and-title rows beside it, then titled rows of cards). Each says the four things a
// post always says, in the same order and in plain words, read from lib/post.ts: what happened,
// who is affected, how sure we are, what to do. The headline links to the incident's page.
import { utcDay } from "@/lib/time";
import { VerdictTag } from "@/components/incident/verdict-tag";
import { ListChecks } from "lucide-react";
import Link from "next/link";

import { ItemDate } from "@/components/feed/item-date";
import { LocalTime } from "@/components/feed/local-time";
import { AiLabel } from "@/components/feed/story-parts";
import { PostPicture } from "@/components/posts/post-picture";
import { Todo } from "@/components/posts/todo";
import { WithTerms } from "@/components/terms/term";
import { eventPath, hasEventPage } from "@/lib/event";
import type { FeedItem } from "@/lib/feed";
import { answer } from "@/lib/post";
import { cn } from "@/lib/utils";

const hrefOf = (item: FeedItem) => (hasEventPage(item.id) ? eventPath(item.id) : undefined);

/** "Data breach · 1Password": what kind, and who, in a quiet line under the headline (never a
 * label above it). */
function Kind({ item, className }: { item: FeedItem; className?: string }) {
  const a = answer(item);
  return (
    <p className={cn("text-[0.8125rem] leading-[1.125rem]", className)} data-slot="kind">
      {[a.kind, a.who ?? a.involves].filter(Boolean).join(" · ")}
    </p>
  );
}

/** How sure we are, in words, with who reported it; a claim in red, as everywhere. */
export function Sure({ item, className }: { item: FeedItem; className?: string }) {
  const a = answer(item);
  if (!a.sure) return null;
  return (
    <p className={cn("text-[0.8125rem] leading-[1.125rem]", className)} data-slot="sure">
      <span className={cn("font-medium", a.sure.claimed ? "text-red-ink" : "text-ink", a.sure.disputed && "line-through")}>
        {a.sure.words}
      </span>
    </p>
  );
}

/** The one large post: the headline over the picture's foot, the answers under it. */
export function FeaturedPost({ item, now }: { item: FeedItem; now?: Date }) {
  const a = answer(item);
  const href = hrefOf(item);
  const id = `featured-${item.id}-headline`;
  return (
    <article aria-labelledby={id} data-slot="featured" className="flex min-w-0 flex-col">
      {/* The headline on a solid dark strip at the picture's foot. It was set over the picture on
          a dark fade, which was a gradient (the owner's ban) and, at large text, ran over what
          followed; the strip grows with its headline. */}
      <div className="relative overflow-hidden rounded-[20px]">
        <PostPicture item={item} morph eager className="aspect-[16/10] rounded-none" />
        <div className="bg-black px-5 py-4 sm:px-7 sm:py-5">
          <h2 id={id} className="text-[1.375rem] leading-[1.75rem] font-semibold tracking-[-0.02em] text-balance text-white sm:text-[1.75rem] sm:leading-[2.125rem] xl:text-[2rem] xl:leading-[2.375rem]">
            {href ? (
              <Link href={href} className="after:absolute after:inset-0 hover:underline hover:decoration-1 hover:underline-offset-4">
                {a.headline}
              </Link>
            ) : (
              a.headline
            )}
          </h2>
        </div>
      </div>
      <div className="mt-4 flex max-w-[72ch] flex-col gap-2">
        {item.verdict && <VerdictTag level={item.verdict.level} label={item.verdict.label} />}
        {a.what && (
          <p className="line-clamp-3 text-[1rem] leading-6 text-ink-2" data-slot="what">
            {a.what.ai && <AiLabel />}
            <WithTerms text={a.what.text} />
          </p>
        )}
        <Kind item={item} className="text-ink-3" />
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <Sure item={item} />
          <span className="text-[0.8125rem] leading-[1.125rem] text-ink-3">
            {item.dateKind === "listed" ? (
              <>Added to CISA&rsquo;s list {utcDay(item.publishedAt, false)}</>
            ) : (
              <>
                First reported <LocalTime iso={item.publishedAt} style="short" now={now} />
              </>
            )}
          </span>
        </div>
        <Todo item={item} />
      </div>
    </article>
  );
}

/** Latest: small rows, a thumbnail and two lines. */
export function LatestList({ items, now }: { items: FeedItem[]; now?: Date }) {
  return (
    <section aria-labelledby="latest-title" className="flex min-w-0 flex-col" data-slot="latest">
      <h2 id="latest-title" className="text-[1.375rem] leading-7 font-semibold tracking-[-0.015em] text-ink">
        Latest
      </h2>
      <ol className="mt-4 flex flex-col gap-5">
        {items.map((item) => {
          const a = answer(item);
          const href = hrefOf(item);
          return (
            <li key={item.id}>
              <article aria-label={a.headline} className="relative grid grid-cols-[112px_minmax(0,1fr)] items-start gap-4 max-[340px]:grid-cols-1">
                {/* the shape of most publishers' pictures (16:9 to 1.91:1), so a wide graphic,
                    often a logo, keeps its words rather than being cut like a photo */}
                <PostPicture item={item} size="small" className="aspect-[16/9] rounded-[10px]" />
                {/* What it means first, then the story, then the one thing to do: a register of
                    incidents to act on, not a list of headlines (round 3 audit, 2026-12-03). */}
                <div className="flex min-w-0 flex-col gap-1">
                  <p className="flex flex-wrap items-center gap-x-2 text-[0.8125rem] leading-[1.125rem] text-ink-3">
                    {item.verdict ? <VerdictTag level={item.verdict.level} label={item.verdict.label} /> : a.kind && <span>{a.kind}</span>}
                    <ItemDate iso={item.publishedAt} listed={item.dateKind === "listed"} now={now} />
                  </p>
                  <h3 className="line-clamp-2 text-[0.9375rem] leading-5 font-semibold text-ink">
                    {href ? (
                      <Link href={href} className="after:absolute after:inset-0 hover:underline hover:decoration-1 hover:underline-offset-4">
                        {a.headline}
                      </Link>
                    ) : (
                      a.headline
                    )}
                  </h3>
                  {item.firstStep ? (
                    <p className="flex gap-1.5 text-[0.8125rem] leading-[1.125rem] text-ink-2" data-slot="latest-step">
                      <ListChecks aria-hidden className="mt-px size-3.5 flex-none text-ink-3" strokeWidth={1.75} />
                      <span className="line-clamp-2 min-w-0">{item.firstStep}</span>
                    </p>
                  ) : (
                    (a.who ?? a.involves ?? a.sure) && (
                      <p className="line-clamp-1 text-[0.8125rem] leading-[1.125rem] text-ink-2">
                        {a.who ?? a.involves ?? (
                          <span className={a.sure!.claimed ? "text-red-ink" : undefined}>{a.sure!.words}</span>
                        )}
                      </p>
                    )
                  )}
                </div>
              </article>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** A card in a theme's row: the picture, what kind and who, the headline, one line, how sure. */
export function PostCard({ item, now, scope = "card", eager = false }: { item: FeedItem; now?: Date; scope?: string; /** On the first screen: requested with the page, not lazily. */ eager?: boolean }) {
  const a = answer(item);
  const href = hrefOf(item);
  // Unique on the page: one incident may sit in more than one row.
  const id = `${scope}-${item.id}-headline`;
  return (
    <article aria-labelledby={id} className="qz-story relative flex min-w-0 flex-col" data-slot="card">
      {/* Home's "Also this week" card (2026-12-03): the rounded picture, the verdict's pill, the
          headline, two lines of what happened, then who, how sure, when and what to do */}
      <PostPicture item={item} eager={eager} className="aspect-[358/214] rounded-[10px] sm:aspect-[384/250] sm:rounded-[8px]" />
      {item.verdict && <VerdictTag level={item.verdict.level} label={item.verdict.label} className="mt-4" />}
      <h3 id={id} className={cn("line-clamp-3 text-[1.1875rem] leading-[1.5625rem] font-semibold text-ink sm:text-[1.3125rem] sm:leading-[1.6875rem]", item.verdict ? "mt-[11px]" : "mt-4")}>
        {href ? (
          <Link href={href} className="after:absolute after:inset-0 hover:underline hover:decoration-1 hover:underline-offset-4">
            {a.headline}
          </Link>
        ) : (
          a.headline
        )}
      </h3>
      {a.what && (
        <p className="mt-[9px] line-clamp-2 text-[0.875rem] leading-5 text-ink-2" data-slot="what">
          {a.what.ai && <AiLabel />}
          <WithTerms text={a.what.text} />
        </p>
      )}
      <Kind item={item} className="mt-3 text-ink-3" />
      <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 text-[0.8125rem] leading-[1.125rem]">
        <Sure item={item} />
        <span className="text-ink-3">
          · <ItemDate iso={item.publishedAt} listed={item.dateKind === "listed"} now={now} />
        </span>
      </div>
      <div className="mt-2">
        <Todo item={item} compact />
      </div>
    </article>
  );
}
