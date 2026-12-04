"use client";
// A card in Home's single-column feed, below the rows (the Home prototype, round 2, 2026-12-03;
// the owner: "the single column feed can be below that content", pointing at komoot's web home
// feed for its card: structure taken, not its colours or type). A large picture across the card
// with, at top left, where komoot puts the author, the source and the verdict chip, and at top
// right, where komoot puts "Follow", the post's one action. The plain headline sits over the
// picture's foot on a solid ink band (not a gradient wash), so it reads over any picture. Under
// it one or two plain lines and "Read more", then one row of actions with real counts.
import { BookmarkCheck, MessageSquare, Share2, ThumbsUp } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { HandledStamp } from "@/components/bencho-pro/handled-stamp";
import { useAct } from "@/components/experience/act";
import { RollingNumber } from "@/components/experience/rolling-number";
import { ActionButton, Chip, SubjectTitle, titleOf } from "@/components/experience/tile";
import { ItemDate } from "@/components/feed/item-date";
import { AiLabel } from "@/components/feed/story-parts";
import { PostPicture } from "@/components/posts/post-picture";
import { WithTerms } from "@/components/terms/term";
import type { FeedItem } from "@/lib/feed";
import { answer } from "@/lib/post";
import { cn } from "@/lib/utils";

const row = "inline-flex h-10 items-center justify-center gap-1.5 rounded-full px-3 text-[0.875rem] text-ink-2 transition-colors duration-(--motion-fast) hover:bg-[color-mix(in_srgb,var(--c-ink)_6%,transparent)] hover:text-ink pointer-coarse:h-11";

export function FeedCard({ item, canRespond, respond }: { item: FeedItem; canRespond: boolean; respond: (item: FeedItem, on: boolean) => Promise<number | null> }) {
  const act = useAct();
  const done = act.handled.includes(item.id);
  const title = titleOf(item);
  const what = answer(item).what;
  const id = `feed-${item.id}-headline`;
  const [useful, setUseful] = useState({ n: item.reactions?.useful ?? 0, mine: false });
  const [hint, setHint] = useState(false);
  // the API's own count only: a tick kept in this browser is counted for no one
  const doneCount = item.reactions?.done ?? 0;

  const toggleUseful = async () => {
    if (!canRespond) return setHint(true);
    const on = !useful.mine;
    setUseful({ n: Math.max(0, useful.n + (on ? 1 : -1)), mine: on });
    const n = await respond(item, on);
    if (n !== null) setUseful({ n, mine: on });
  };

  return (
    <article aria-labelledby={id} className="overflow-hidden rounded-[22px] border border-rule bg-raised" data-slot="feed-card" data-handled={done || undefined}>
      <div className="hst-tile relative" data-handled={done || undefined}>
        <PostPicture item={item} className="aspect-[4/3] rounded-none sm:aspect-[16/10]" />
        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3 sm:p-4">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <span className="inline-flex h-6 max-w-full items-center truncate rounded-full bg-black/85 px-2.5 text-[0.75rem] leading-4 font-bold text-white" data-slot="feed-source">
              {item.publisher}
            </span>
            {item.verdict && <Chip level={item.verdict.level} />}
          </div>
          <ActionButton item={item} className="max-w-[55%] flex-none shadow-[0_1px_3px_rgb(0_0_0/0.25)]" />
        </div>
        {/* a solid ink band, not a fade: the headline reads over any picture */}
        <div className="absolute inset-x-0 bottom-0 bg-black/85 px-4 pt-3 pb-3.5 sm:px-6 sm:pb-4">
          <p className="text-[0.75rem] leading-4 text-white/75">
            <ItemDate iso={item.publishedAt} listed={item.dateKind === "listed"} />
            {item.because?.[0] && <> · You use {item.because[0].name}</>}
          </p>
          <h3 id={id} className="mt-1 line-clamp-3 text-[1.1875rem] leading-[1.5rem] font-bold tracking-[-0.012em] text-white sm:text-[1.5rem] sm:leading-[1.875rem]">
            <Link href={`/events/${item.id}`} className="hover:underline hover:decoration-1 hover:underline-offset-4">
              <SubjectTitle item={item} />
            </Link>
          </h3>
        </div>
        {done && <HandledStamp />}
      </div>
      <div className="px-4 pt-3.5 sm:px-6">
        {what && what.text !== title.text && (
          <p className="line-clamp-2 text-[0.9375rem] leading-[1.375rem] text-ink-2" data-slot="feed-what">
            {what.ai && <AiLabel />}
            <WithTerms text={what.text} />
          </p>
        )}
        <Link href={`/events/${item.id}`} className="mt-1 inline-block text-[0.875rem] leading-5 font-bold text-ink underline decoration-rule underline-offset-4 hover:decoration-ink">
          Read more
        </Link>
      </div>
      <div className="mt-2 grid grid-cols-4 px-2 pb-2 sm:px-4" data-slot="feed-actions">
        <button type="button" onClick={toggleUseful} aria-pressed={canRespond ? useful.mine : undefined} className={cn(row, useful.mine && "text-ink")} data-reaction="useful">
          <ThumbsUp aria-hidden className="size-[18px]" strokeWidth={useful.mine ? 2.25 : 1.75} />
          {useful.n > 0 ? <RollingNumber value={useful.n} /> : <span className="max-sm:sr-only">Useful</span>}
        </button>
        <span className={cn(row, "cursor-default text-ink-3 hover:bg-transparent hover:text-ink-3")} aria-disabled="true" title="Comments open soon" data-slot="comments-slot">
          <MessageSquare aria-hidden className="size-[18px]" strokeWidth={1.75} />
          <span className="max-sm:sr-only">Soon</span>
        </span>
        <button type="button" onClick={() => act.mark(item, !done)} aria-pressed={done} className={cn(row, done && "text-(--c-done)")} data-slot="mark-done">
          <BookmarkCheck aria-hidden className="size-[18px]" strokeWidth={done ? 2.25 : 1.75} />
          {doneCount > 0 ? <RollingNumber value={doneCount} /> : <span className="max-sm:sr-only">Done</span>}
        </button>
        <button type="button" onClick={() => act.share(item)} className={row} data-slot="share">
          <Share2 aria-hidden className="size-[18px]" strokeWidth={1.75} />
          <span className="max-sm:sr-only">Share</span>
        </button>
      </div>
      {hint && (
        <p role="status" className="px-6 pb-4 text-[0.8125rem] leading-[1.125rem] text-ink-3">
          <Link href="/sign-in" className="text-ink-2 underline decoration-rule underline-offset-4 hover:text-ink">
            Sign in
          </Link>{" "}
          to respond. Anyone can see the counts.
        </p>
      )}
    </article>
  );
}
