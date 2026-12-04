"use client";
// A "Latest" row on Home, as Figma concept A draws it: the words on the left (pill, a 36px
// headline, the grey plain summary, the real logo with "Name · Reported by … · date" and the
// outlets line, the one action as a dark button, then Useful, comments, Mark done and Share along
// the bottom) and a large rounded picture on the right; with no picture, the real logo large on
// the neutral area (the picture component's own tile). Counts are the API's real numbers, zero
// included. Comments are a count only until the comments API is merged (no thread, nothing to
// open yet).
import { CheckCircle2, MessageCircle, Share, ThumbsUp } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { useAct } from "@/components/experience/act";
import { RollingNumber } from "@/components/experience/rolling-number";
import { aboutOf, ActionButton, Picture, summaryOf, titleOf, VerdictWord } from "@/components/experience/tile";
import { CompanyAvatar } from "@/components/feed/company-avatar";
import { ItemDate } from "@/components/feed/item-date";
import type { FeedItem } from "@/lib/feed";
import { photoOf } from "@/lib/post";
import { cn } from "@/lib/utils";

type Respond = (item: FeedItem, on: boolean) => Promise<number | null>;

const quiet = "inline-flex h-9 items-center gap-[7px] text-[12.5px] font-medium text-(--qz-text) hover:text-(--qz-ink) sm:text-[13.5px] pointer-coarse:h-11 [&>svg]:size-[17px] [&>svg]:text-(--qz-label) sm:[&>svg]:size-[19px]";

/** The second line under the byline: how many outlets, who confirmed it, whether attackers are
 * already using it, and whose picture it is; each from the incident's own data. */
function outletsLine(item: FeedItem): string {
  const outlets = new Set(item.sources.map((s) => s.publisher)).size;
  const parts: string[] = [];
  if (outlets > 1) parts.push(`${outlets} outlets`);
  else if (item.sources[0]?.publisher) parts.push(`Listed by ${item.sources[0].publisher}`);
  if (item.trust?.status === "confirmed") parts.push(`confirmed by ${aboutOf(item)}`);
  if (item.live || item.tabs?.includes("under-attack")) parts.push("attackers are already using it");
  const pic = photoOf(item);
  if (pic?.publisher) parts.push(`Image: ${pic.publisher}`);
  return parts.join(" · ");
}

function Reactions({ item, canRespond, respond }: { item: FeedItem; canRespond: boolean; respond: Respond }) {
  const act = useAct();
  const done = act.handled.includes(item.id);
  const [useful, setUseful] = useState({ n: item.reactions?.useful ?? 0, mine: false });
  const [hint, setHint] = useState(false);
  const toggleUseful = async () => {
    if (!canRespond) return setHint(true);
    const on = !useful.mine;
    setUseful({ n: Math.max(0, useful.n + (on ? 1 : -1)), mine: on });
    const n = await respond(item, on);
    if (n !== null) setUseful({ n, mine: on });
  };
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-y-1 sm:justify-start sm:gap-x-[30px]" data-slot="feed-actions">
        <button type="button" onClick={toggleUseful} aria-pressed={canRespond ? useful.mine : undefined} className={cn(quiet, useful.mine && "text-(--qz-ink)")} data-reaction="useful">
          <ThumbsUp aria-hidden className="size-[18px]" strokeWidth={useful.mine ? 2.25 : 1.75} />
          Useful <RollingNumber value={useful.n} />
        </button>
        <span className={cn(quiet, "cursor-default hover:text-(--qz-text)")} aria-disabled="true" title="Comments open soon" data-slot="comments-slot">
          <MessageCircle aria-hidden className="size-[18px]" strokeWidth={1.75} />0 comments
        </span>
        <button type="button" onClick={() => act.mark(item, !done)} aria-pressed={done} className={cn(quiet, done && "text-(--qz-ink)")} data-slot="mark-done">
          <CheckCircle2 aria-hidden className={cn("size-[18px]", done && "qz-tick")} strokeWidth={done ? 2.25 : 1.75} />
          {done ? "Done" : "Mark done"}
        </button>
        <button type="button" onClick={() => act.share(item)} className={quiet} data-slot="share">
          <Share aria-hidden className="size-[18px]" strokeWidth={1.75} />
          Share
        </button>
      </div>
      {hint && (
        <p role="status" className="text-[13px] leading-[18px] text-(--qz-meta)">
          <Link href="/sign-in" className="text-(--qz-ink) underline underline-offset-2">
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
  const summary = summaryOf(item, 85);
  const id = `feed-${item.id}-headline`;
  return (
    <article aria-labelledby={id} className="qz-story grid gap-[18px] lg:grid-cols-[minmax(0,1fr)_712px] lg:gap-14" data-slot={photoOf(item) ? "feed-card" : "feed-row"} data-handled={done || undefined}>
      <Picture item={item} className="aspect-[358/238] w-full rounded-[12px] lg:order-2 lg:aspect-[712/430] lg:rounded-[14px]" />
      <div className="flex min-w-0 flex-col lg:order-1 lg:min-h-[430px]">
        {item.verdict && <VerdictWord level={item.verdict.level} />}
        <h3 id={id} className="qz-head qz-latest qz-hed mt-[18px] text-[24px] leading-[28px] font-semibold text-(--qz-ink) lg:text-[36px] lg:leading-[40px]">
          <Link href={`/events/${item.id}`}>{title.text}</Link>
        </h3>
        {summary && (
          <p className="mt-[18px] line-clamp-2 text-[15px] leading-[22px] text-(--qz-text) lg:text-[17px] lg:leading-[25px]" data-slot="feed-what">
            {summary}
          </p>
        )}
        <div className="mt-[26px] flex items-start gap-3" data-slot="about">
          {item.logo && <CompanyAvatar noLetter organization={item.logo.title} logo={item.logo} className="size-7 flex-none border border-(--qz-rule) lg:size-8" />}
          <p className="min-w-0 text-[13px] leading-[18px] text-(--qz-meta)">
            <span className="text-[14px] leading-[18px] font-semibold text-(--qz-ink)">{aboutOf(item)}</span> · Reported by {item.publisher} · <ItemDate iso={item.publishedAt} listed={item.dateKind === "listed"} />
            <br />
            <span data-slot="feed-source">{outletsLine(item)}</span>
          </p>
        </div>
        <ActionButton item={item} className="mt-6" />
        <div className="mt-auto pt-6">
          <Reactions item={item} canRespond={canRespond} respond={respond} />
        </div>
      </div>
    </article>
  );
}

/** Kept for parts that import it: a picture-less row is the same row. */
export const FeedRow = FeedCard;
