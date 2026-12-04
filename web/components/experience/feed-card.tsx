"use client";
// Home's single column, copied from The New Yorker's "The Latest" list (the home rebuild,
// 2026-12-03): a 4:3 picture at the left (283px at 1440), and beside it the rubric (here the
// verdict), the headline in their display face, the dek in their text face (here the first step,
// else the plain summary), the byline (here what it is about and when). Under it the one action in
// their pill and the responses as small text. An incident with no picture keeps the same text
// column with no picture and no placeholder.
import { BookmarkCheck, Share2, ThumbsUp } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { HandledStamp } from "@/components/bencho-pro/handled-stamp";
import { useAct } from "@/components/experience/act";
import { RollingNumber } from "@/components/experience/rolling-number";
import { ActionButton, Byline, dekOf, titleOf, VerdictWord } from "@/components/experience/tile";
import { PostPicture } from "@/components/posts/post-picture";
import type { FeedItem } from "@/lib/feed";
import { cn } from "@/lib/utils";

const quiet = "ny-ui inline-flex h-9 items-center gap-1.5 px-2 text-[12px] text-(--ny-dek) hover:text-(--ny-ink) pointer-coarse:h-11";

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
      <div className="flex flex-wrap items-center gap-x-1 gap-y-1" data-slot="feed-actions">
        <ActionButton item={item} className="mr-2" />
        <button type="button" onClick={toggleUseful} aria-pressed={canRespond ? useful.mine : undefined} className={cn(quiet, useful.mine && "text-(--ny-ink)")} data-reaction="useful">
          <ThumbsUp aria-hidden className="size-4" strokeWidth={useful.mine ? 2 : 1.5} />
          Useful
          {useful.n > 0 && <RollingNumber value={useful.n} />}
        </button>
        <button type="button" onClick={() => act.mark(item, !done)} aria-pressed={done} className={cn(quiet, done && "text-(--ny-ink)")} data-slot="mark-done">
          <BookmarkCheck aria-hidden className="size-4" strokeWidth={done ? 2 : 1.5} />
          {done ? "Done" : "Mark done"}
          {doneCount > 0 && <RollingNumber value={doneCount} />}
        </button>
        <button type="button" onClick={() => act.share(item)} className={quiet} data-slot="share">
          <Share2 aria-hidden className="size-4" strokeWidth={1.5} />
          Share
        </button>
      </div>
      {hint && (
        <p role="status" className="ny-ui text-[12px] leading-4 text-(--ny-dek)">
          <Link href="/sign-in" className="underline">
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
  const dek = dekOf(item);
  return (
    <div className="flex min-w-0 flex-col">
      {item.verdict && <VerdictWord level={item.verdict.level} />}
      <h3 id={id} className="ny-display mt-1 text-[22px] leading-[26px] text-(--ny-ink) lg:text-[26px] lg:leading-[30px]">
        <Link href={`/events/${item.id}`} className="hover:underline hover:decoration-1 hover:underline-offset-4">
          {title.text}
        </Link>
      </h3>
      {dek && (
        <p className="ny-text mt-2 line-clamp-3 max-w-[62ch] text-[17px] leading-[24px] text-(--ny-dek) lg:text-[19px] lg:leading-[26px]" data-slot="feed-what">
          {dek}
        </p>
      )}
      <Byline item={item} className="mt-3" />
      <p className="ny-ui mt-1 text-[12px] leading-4 text-(--ny-dek)" data-slot="feed-source">
        Reported by {item.publisher}
      </p>
      <div className="mt-3">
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
    <article aria-labelledby={id} className="card relative grid gap-4 sm:grid-cols-[283px_minmax(0,1fr)] sm:gap-6" data-slot="feed-card" data-handled={done || undefined}>
      <Link href={`/events/${item.id}`} tabIndex={-1} aria-hidden className="hst-tile relative block aspect-[4/3] self-start overflow-hidden bg-(--ny-rule)" data-handled={done || undefined}>
        <PostPicture item={item} morph cover photoFirst className="absolute inset-0 h-full rounded-none" />
        {done && <HandledStamp />}
      </Link>
      <Body item={item} id={id} canRespond={canRespond} respond={respond} />
    </article>
  );
}

/** A picture-less incident in the column: the same text, set where the words go, no placeholder. */
export function FeedRow({ item, canRespond = false, respond = async () => null }: { item: FeedItem; canRespond?: boolean; respond?: Respond }) {
  const act = useAct();
  const done = act.handled.includes(item.id);
  const id = `row-${item.id}-headline`;
  return (
    <article aria-labelledby={id} className="hst-tile relative grid gap-4 sm:grid-cols-[283px_minmax(0,1fr)] sm:gap-6" data-slot="feed-row" data-handled={done || undefined}>
      <span aria-hidden className="max-sm:hidden" />
      <Body item={item} id={id} canRespond={canRespond} respond={respond} />
      {done && <HandledStamp />}
    </article>
  );
}
