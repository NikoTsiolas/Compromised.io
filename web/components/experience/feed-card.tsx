"use client";
// Home's single column, below the rows (the home rebuild, 2026-12-03). The owner asked for the
// feed "below that content … with the side bar on the left and the content moved a bit to the
// right", pointing at komoot's feed card; his main reference since is The New Yorker, whose "The
// Latest" list this follows: the picture at the left at real size, beside it the serif headline,
// a short serif summary and the byline, then the one action and the responses with real counts.
// No box round a post: a hairline and space separate one from the next. An incident with no
// picture keeps the same text column, led by its real logo (or nothing), never a grey placeholder.
import { BookmarkCheck, Share2, ThumbsUp } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { HandledStamp } from "@/components/bencho-pro/handled-stamp";
import { useAct } from "@/components/experience/act";
import { RollingNumber } from "@/components/experience/rolling-number";
import { ActionButton, Byline, titleOf } from "@/components/experience/tile";
import { CompanyAvatar } from "@/components/feed/company-avatar";
import { AiLabel } from "@/components/feed/story-parts";
import { PostPicture } from "@/components/posts/post-picture";
import { WithTerms } from "@/components/terms/term";
import type { FeedItem } from "@/lib/feed";
import { answer } from "@/lib/post";
import { cn } from "@/lib/utils";

const quiet =
  "inline-flex h-10 items-center gap-1.5 px-2 text-[0.8125rem] font-semibold text-ink-2 transition-colors duration-(--motion-fast) hover:text-ink pointer-coarse:h-11";

type Respond = (item: FeedItem, on: boolean) => Promise<number | null>;

function Actions({ item, canRespond, respond }: { item: FeedItem; canRespond: boolean; respond: Respond }) {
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
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1" data-slot="feed-actions">
        <ActionButton item={item} className="mr-2" />
        <button type="button" onClick={toggleUseful} aria-pressed={canRespond ? useful.mine : undefined} className={cn(quiet, useful.mine && "text-ink")} data-reaction="useful">
          <ThumbsUp aria-hidden className="size-4" strokeWidth={useful.mine ? 2.25 : 1.75} />
          Useful
          {useful.n > 0 && (
            <span className="data font-normal">
              <RollingNumber value={useful.n} />
            </span>
          )}
        </button>
        <button type="button" onClick={() => act.mark(item, !done)} aria-pressed={done} className={cn(quiet, done && "text-ink")} data-slot="mark-done">
          <BookmarkCheck aria-hidden className="size-4" strokeWidth={done ? 2.5 : 1.75} />
          {done ? "Done" : "Mark done"}
          {doneCount > 0 && (
            <span className="data font-normal">
              <RollingNumber value={doneCount} />
            </span>
          )}
        </button>
        <button type="button" onClick={() => act.share(item)} className={quiet} data-slot="share">
          <Share2 aria-hidden className="size-4" strokeWidth={1.75} />
          Share
        </button>
      </div>
      {hint && (
        <p role="status" className="text-[0.8125rem] leading-[1.125rem] text-ink-2">
          <Link href="/sign-in" className="text-ink underline decoration-rule underline-offset-4">
            Sign in
          </Link>{" "}
          to respond. Anyone can see the counts.
        </p>
      )}
    </>
  );
}

function Body({ item, id, canRespond, respond }: { item: FeedItem; id: string; canRespond: boolean; respond: Respond }) {
  const title = titleOf(item);
  const what = answer(item).what;
  return (
    <div className="flex min-w-0 flex-col gap-2.5">
      <h3 id={id} className="serif text-[1.375rem] leading-[1.15] text-ink sm:text-[1.625rem]">
        <Link href={`/events/${item.id}`}>
          <span className="draw">{title.text}</span>
        </Link>
      </h3>
      {what && what.text !== title.text && (
        <p className="serif-text line-clamp-3 max-w-[62ch] text-[1rem] leading-[1.55] text-ink-2" data-slot="feed-what">
          {what.ai && <AiLabel />}
          <WithTerms text={what.text} />
        </p>
      )}
      <Byline item={item} />
      <p className="text-[0.75rem] leading-4 text-ink-2" data-slot="feed-source">
        Reported by {item.publisher}
      </p>
      <div className="pt-1">
        <Actions item={item} canRespond={canRespond} respond={respond} />
      </div>
    </div>
  );
}

export function FeedCard({ item, canRespond, respond }: { item: FeedItem; canRespond: boolean; respond: Respond }) {
  const act = useAct();
  const done = act.handled.includes(item.id);
  const id = `feed-${item.id}-headline`;
  return (
    <article aria-labelledby={id} className="card relative grid gap-5 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-7" data-slot="feed-card" data-handled={done || undefined}>
      <Link href={`/events/${item.id}`} tabIndex={-1} aria-hidden className="hst-tile relative block aspect-[4/3] self-start overflow-hidden bg-pic" data-handled={done || undefined}>
        <PostPicture item={item} morph cover photoFirst className="absolute inset-0 h-full rounded-none" />
        {done && <HandledStamp />}
      </Link>
      <Body item={item} id={id} canRespond={canRespond} respond={respond} />
    </article>
  );
}

/** A picture-less incident in the column: the same text column, led by the real logo or nothing. */
export function FeedRow({ item, canRespond = false, respond = async () => null }: { item: FeedItem; canRespond?: boolean; respond?: Respond }) {
  const act = useAct();
  const done = act.handled.includes(item.id);
  const id = `row-${item.id}-headline`;
  return (
    <article aria-labelledby={id} className="hst-tile relative grid gap-5 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-7" data-slot="feed-row" data-handled={done || undefined}>
      <div className="flex items-start justify-end max-sm:hidden" aria-hidden>
        {item.logo && <CompanyAvatar noLetter organization={item.logo.title} logo={item.logo} size="lg" />}
      </div>
      <Body item={item} id={id} canRespond={canRespond} respond={respond} />
      {done && <HandledStamp />}
    </article>
  );
}
