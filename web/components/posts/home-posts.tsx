// The first page's three kinds of post (#23), after the owner's reference (the Essos blog layout:
// one large featured post with its headline over the picture's lower part, a Latest column of
// small picture-and-title rows beside it, then titled rows of cards). Each says the four things a
// post always says, in the same order and in plain words, read from lib/post.ts: what happened,
// who is affected, how sure we are, what to do. The headline links to the incident's page.
import { VerdictTag } from "@/components/incident/verdict-tag";
import Link from "next/link";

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
    <p className={cn("text-[13px] leading-[18px]", className)} data-slot="kind">
      {[a.kind, a.who ?? a.involves].filter(Boolean).join(" · ")}
    </p>
  );
}

/** How sure we are, in words, with who reported it; a claim in red, as everywhere. */
export function Sure({ item, className }: { item: FeedItem; className?: string }) {
  const a = answer(item);
  if (!a.sure) return null;
  return (
    <p className={cn("text-[13px] leading-[18px]", className)} data-slot="sure">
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
      {/* The picture and the headline share one grid cell, so a long headline (large text, 200%
          zoom) makes the frame taller instead of spilling over what is above it (round 1 phone
          audit: SAP's headline was drawn over the Choose band). */}
      <div className="featured-frame relative grid grid-cols-[minmax(0,1fr)]">
        <PostPicture item={item} morph eager className="aspect-[4/3] w-full min-w-0 self-stretch rounded-[20px] [grid-area:1/1] [--pic-foot:38%] sm:aspect-[16/10] sm:[--pic-foot:34%]" />
        {/* the headline over the picture's foot, on a soft dark fade so it reads on any photo */}
        <div className="featured-band z-[1] self-end rounded-b-[20px] px-5 pt-16 pb-5 [grid-area:1/1] sm:px-7 sm:pt-24 sm:pb-6">
          <h2 id={id} className="text-[24px] leading-[29px] font-bold tracking-[-0.02em] text-balance text-white sm:text-[30px] sm:leading-[36px] xl:text-[34px] xl:leading-[40px]">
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
        {/* the verdict and what it means for customers, as every other post has it (round 1
            audits: the lead was the only post with no verdict) */}
        {item.verdict && (
          <div className="flex flex-col gap-1" data-slot="featured-verdict">
            <VerdictTag level={item.verdict.level} label={item.verdict.label} className="text-[15px] leading-[22px]" />
            {item.verdict.reason && <p className="text-[15px] leading-[22px] text-ink">{item.verdict.reason}</p>}
          </div>
        )}
        {a.what && (
          <p className="line-clamp-3 text-[16px] leading-6 text-ink-2" data-slot="what">
            {a.what.ai && <AiLabel />}
            <WithTerms text={a.what.text} />
          </p>
        )}
        <Kind item={item} className="text-ink-3" />
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <Sure item={item} />
          <span className="text-[13px] leading-[18px] text-ink-3">
            First reported <LocalTime iso={item.publishedAt} style="short" now={now} className="font-mono text-[12px]" />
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
      <h2 id="latest-title" className="text-[22px] leading-7 font-bold tracking-[-0.015em] text-ink">
        Latest
      </h2>
      <ol className="mt-4 flex flex-col gap-5">
        {items.map((item) => {
          const a = answer(item);
          const href = hrefOf(item);
          return (
            <li key={item.id}>
              <article aria-label={a.headline} className="relative grid grid-cols-[112px_minmax(0,1fr)] items-start gap-4 max-[359px]:grid-cols-1 max-[359px]:gap-2">
                {/* the shape of most publishers' pictures (16:9 to 1.91:1), so a wide graphic,
                    often a logo, keeps its words rather than being cut like a photo */}
                <PostPicture item={item} size="small" className="aspect-[16/9] rounded-[10px]" />
                <div className="flex min-w-0 flex-col gap-1">
                  <h3 className="line-clamp-3 text-[15px] leading-5 font-bold text-ink">
                    {href ? (
                      <Link href={href} className="after:absolute after:inset-0 hover:underline hover:decoration-1 hover:underline-offset-4">
                        {a.headline}
                      </Link>
                    ) : (
                      a.headline
                    )}
                  </h3>
                  {item.verdict && <VerdictTag level={item.verdict.level} label={item.verdict.label} />}
                  <p className="text-[13px] leading-[18px] text-ink-3">
                    {a.sure ? (
                      <span className={a.sure.claimed ? "text-red-ink" : undefined}>{a.sure.words}</span>
                    ) : (
                      a.kind
                    )}
                    {" · "}
                    <LocalTime iso={item.publishedAt} style="short" now={now} className="font-mono text-[12px]" />
                  </p>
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
export function PostCard({ item, now, scope = "card" }: { item: FeedItem; now?: Date; scope?: string }) {
  const a = answer(item);
  const href = hrefOf(item);
  // Unique on the page: one incident may sit in more than one row.
  const id = `${scope}-${item.id}-headline`;
  return (
    <article aria-labelledby={id} className="relative flex min-w-0 flex-col" data-slot="card">
      <PostPicture item={item} className="aspect-[3/2] rounded-[16px]" />
      <h3 id={id} className="mt-3 line-clamp-2 text-[17px] leading-[23px] font-bold tracking-[-0.01em] text-ink">
        {href ? (
          <Link href={href} className="after:absolute after:inset-0 hover:underline hover:decoration-1 hover:underline-offset-4">
            {a.headline}
          </Link>
        ) : (
          a.headline
        )}
      </h3>
      {item.verdict && <VerdictTag level={item.verdict.level} label={item.verdict.label} className="mt-2" />}
      {a.what && (
        <p className="mt-1.5 line-clamp-2 text-[14px] leading-5 text-ink-2" data-slot="what">
          {a.what.ai && <AiLabel />}
          <WithTerms text={a.what.text} />
        </p>
      )}
      <Kind item={item} className="mt-2 text-ink-3" />
      <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 text-[13px] leading-[18px]">
        <Sure item={item} />
        <span className="text-ink-3">
          · <LocalTime iso={item.publishedAt} style="short" now={now} className="font-mono text-[12px]" />
        </span>
      </div>
      {a.todo && (
        <div className="mt-2">
          <Todo item={item} compact />
        </div>
      )}
    </article>
  );
}
