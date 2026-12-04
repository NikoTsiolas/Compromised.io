"use client";
// Home's single column, below the rows (the home rebuild, 2026-12-03; the owner: "the single
// column feed can be below that content", pointing at komoot's web feed card for its structure).
// With a picture: the picture across the column, the source at its top left and the one action at
// its top right (where komoot puts the author and "Follow"), the company and the plain headline on
// its foot; under it one plain line and a row of actions with real counts. No box round it: a
// hairline and space separate one post from the next. Without a picture: a typographic row, the
// company's real logo, its name, the headline and the one action; never a grey placeholder.
import { BookmarkCheck, MessageSquare, Share2, ThumbsUp } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { HandledStamp } from "@/components/bencho-pro/handled-stamp";
import { useAct } from "@/components/experience/act";
import { RollingNumber } from "@/components/experience/rolling-number";
import { aboutLine, aboutOf, ActionButton, titleOf, VerdictWord } from "@/components/experience/tile";
import { CompanyAvatar } from "@/components/feed/company-avatar";
import { ItemDate } from "@/components/feed/item-date";
import { AiLabel } from "@/components/feed/story-parts";
import { PostPicture } from "@/components/posts/post-picture";
import { WithTerms } from "@/components/terms/term";
import type { FeedItem } from "@/lib/feed";
import { answer } from "@/lib/post";
import { cn } from "@/lib/utils";

const row =
  "inline-flex h-10 items-center justify-center gap-1.5 rounded-full px-3 text-[0.875rem] text-ink-2 transition-colors duration-(--motion-fast) hover:bg-[color-mix(in_srgb,var(--c-ink)_8%,transparent)] hover:text-ink pointer-coarse:h-11";

type Respond = (item: FeedItem, on: boolean) => Promise<number | null>;

function Responses({ item, canRespond, respond }: { item: FeedItem; canRespond: boolean; respond: Respond }) {
  const act = useAct();
  const done = act.handled.includes(item.id);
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
    <>
      <div className="-ml-3 flex flex-wrap items-center gap-1" data-slot="feed-actions">
        <button type="button" onClick={toggleUseful} aria-pressed={canRespond ? useful.mine : undefined} className={cn(row, useful.mine && "text-ink")} data-reaction="useful">
          <ThumbsUp aria-hidden className="size-[18px]" strokeWidth={useful.mine ? 2.25 : 1.75} />
          {useful.n > 0 ? <RollingNumber value={useful.n} /> : <span>Useful</span>}
        </button>
        <span className={cn(row, "cursor-default text-ink-3 hover:bg-transparent hover:text-ink-3")} aria-disabled="true" title="Comments open soon" data-slot="comments-slot">
          <MessageSquare aria-hidden className="size-[18px]" strokeWidth={1.75} />
          <span>Soon</span>
        </span>
        <button type="button" onClick={() => act.mark(item, !done)} aria-pressed={done} className={cn(row, done && "font-bold text-ink")} data-slot="mark-done">
          <BookmarkCheck aria-hidden className="size-[18px]" strokeWidth={done ? 2.5 : 1.75} />
          {doneCount > 0 ? <RollingNumber value={doneCount} /> : <span>{done ? "Done" : "Mark done"}</span>}
        </button>
        <button type="button" onClick={() => act.share(item)} className={row} data-slot="share">
          <Share2 aria-hidden className="size-[18px]" strokeWidth={1.75} />
          <span>Share</span>
        </button>
      </div>
      {hint && (
        <p role="status" className="text-[0.8125rem] leading-[1.125rem] text-ink-3">
          <Link href="/sign-in" className="text-ink-2 underline decoration-rule underline-offset-4 hover:text-ink">
            Sign in
          </Link>{" "}
          to respond. Anyone can see the counts.
        </p>
      )}
    </>
  );
}

export function FeedCard({ item, canRespond, respond }: { item: FeedItem; canRespond: boolean; respond: Respond }) {
  const act = useAct();
  const done = act.handled.includes(item.id);
  const title = titleOf(item);
  const what = answer(item).what;
  const id = `feed-${item.id}-headline`;
  return (
    <article aria-labelledby={id} className="flex flex-col gap-4" data-slot="feed-card" data-handled={done || undefined}>
      <div className="poster hst-tile dim relative aspect-[4/3] overflow-hidden rounded-[6px] bg-pic sm:aspect-[16/10]" data-handled={done || undefined}>
        <PostPicture item={item} morph cover className="absolute inset-0 h-full rounded-none" />
        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4 sm:p-5">
          <span className="label inline-flex min-w-0 items-center gap-2 text-[0.8125rem] leading-4 text-white" data-slot="feed-source">
            <span className="truncate">{item.publisher}</span>
            <span aria-hidden className="text-white/50">·</span>
            <ItemDate iso={item.publishedAt} listed={item.dateKind === "listed"} />
          </span>
          <ActionButton item={item} onPicture className="max-w-[58%] flex-none" />
        </div>
        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2.5 p-4 sm:p-6">
          <p className="label flex items-center gap-2 text-[0.9375rem] leading-5 text-white" data-slot="about">
            {item.logo && <CompanyAvatar noLetter organization={item.logo.title} logo={item.logo} size="sm" className="ring-1 ring-white/30" />}
            <span className="truncate">{aboutLine(item, title.text)}</span>
            {item.verdict && <VerdictWord level={item.verdict.level} onPicture className="ml-2" />}
          </p>
          <h3 id={id} className="display line-clamp-3 text-[1.625rem] leading-[1.05] text-balance text-white sm:text-[2.125rem]">
            <Link href={`/events/${item.id}`} className="outline-none after:absolute after:inset-0 after:content-[''] focus-visible:underline">
              {title.text}
            </Link>
          </h3>
        </div>
        {done && <HandledStamp />}
      </div>
      {what && what.text !== title.text && (
        <p className="line-clamp-2 max-w-[62ch] text-[1rem] leading-6 text-ink-2" data-slot="feed-what">
          {what.ai && <AiLabel />}
          <WithTerms text={what.text} />
        </p>
      )}
      <Responses item={item} canRespond={canRespond} respond={respond} />
    </article>
  );
}

/** A picture-less incident in the column: set in type, led by the company's real logo and name. */
export function FeedRow({ item }: { item: FeedItem }) {
  const act = useAct();
  const done = act.handled.includes(item.id);
  const title = titleOf(item);
  const id = `row-${item.id}-headline`;
  return (
    <article aria-labelledby={id} className="hst-tile relative grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]" data-slot="feed-row" data-handled={done || undefined}>
      {item.logo ? <CompanyAvatar noLetter organization={item.logo.title} logo={item.logo} /> : <span aria-hidden className="size-10" />}
      <div className="min-w-0">
        <p className="label flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.9375rem] leading-5 text-ink" data-slot="about">
          {aboutOf(item)}
          {item.verdict && <VerdictWord level={item.verdict.level} />}
        </p>
        <h3 id={id} className="display mt-1.5 text-[1.3125rem] leading-[1.15] text-ink">
          <Link href={`/events/${item.id}`} className="hover:underline hover:decoration-2 hover:underline-offset-4">
            {title.text}
          </Link>
        </h3>
        <p className="mt-1.5 text-[0.8125rem] leading-[1.125rem] text-ink-3">
          {item.publisher} · <ItemDate iso={item.publishedAt} listed={item.dateKind === "listed"} />
        </p>
      </div>
      <div className="col-start-2 sm:col-start-3 sm:row-start-1 sm:self-center">
        <ActionButton item={item} />
      </div>
      {done && <HandledStamp />}
    </article>
  );
}
