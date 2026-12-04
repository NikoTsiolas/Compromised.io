"use client";
// Home's stories, copied slot for slot from The New Yorker's web home (the home rebuild,
// 2026-12-03; the owner: "copy it one for one color and all then we'll modify"). Their units and
// our content in them:
//   - the lead ("focus unit"): words centred in the left half (hed 36/40 in their display face,
//     dek 21/28 #333 ending in the bold byline), a 2:3 picture in the right half, their round
//     "Listen" pill under the dek: here the one action;
//   - a column card ("smart item"): a 4:3 picture, the rubric in #DB3334 (here the verdict), the
//     hed 22/28, the dek 17/24 #333 (here the first step, else the plain summary), the byline
//     15px 600 (here what it is about and when), then the one action as a small pill.
// Words never sit on a picture. Never says a reader is safe or hit: verdicts are about customers.
import { Check, Share2 } from "lucide-react";
import Link from "next/link";
import { Fragment } from "react";

import { HandledStamp } from "@/components/bencho-pro/handled-stamp";
import { useAct, verbFor } from "@/components/experience/act";
import { ItemDate } from "@/components/feed/item-date";
import { PostPicture } from "@/components/posts/post-picture";
import type { VerdictLevel } from "@/lib/api";
import type { FeedItem } from "@/lib/feed";
import { VERDICT } from "@/lib/incident";
import { answer } from "@/lib/post";
import { cn } from "@/lib/utils";

/** The site's own plain words for a post when it has them, else the publisher's headline. */
export function titleOf(item: FeedItem): { text: string; ai: boolean } {
  if (item.release) return { text: item.release.summary, ai: false };
  if (item.plainSummary) return { text: item.plainSummary, ai: false };
  return { text: item.headline, ai: false };
}

/** What a post is about: the organisation hit, else the product or its maker. */
export function aboutOf(item: FeedItem): string {
  return item.victims?.[0]?.name ?? item.organization ?? item.products?.[0] ?? item.vendor ?? item.publisher;
}

/** The dek: the first step when there is one ("what to do"), else the plain summary. */
export function dekOf(item: FeedItem): string | null {
  const title = titleOf(item).text;
  if (item.firstStep) return `What to do: ${item.firstStep.replace(/\.$/, "")}.`;
  const what = answer(item).what?.text ?? null;
  return what && what !== title ? what : null;
}

/** Kept for parts that import it. */
export function Words({ text }: { text: string }) {
  return <Fragment>{text}</Fragment>;
}

/** The verdict in their rubric's place and colour (#DB3334), as a word, never hue alone. */
export function VerdictWord({ level, className }: { level: VerdictLevel; className?: string }) {
  const v = VERDICT[level];
  return (
    <span className={cn("ny-rubric block", level === "not_enough_known" && "text-(--ny-dek)", className)} data-slot="verdict-chip" data-level={level}>
      {v.label}
    </span>
  );
}

/** Kept for the parts that still import the chip by its old name. */
export const Chip = VerdictWord;

/** Their byline's place: what the incident is about and when. */
export function Byline({ item, className }: { item: FeedItem; className?: string }) {
  const because = item.because?.[0];
  return (
    <p className={cn("ny-byline", className)} data-slot="about">
      {because ? `You use ${because.name}` : aboutOf(item)}
      <span className="ny-ui ml-2 text-[12px] text-(--ny-dek)">
        <ItemDate iso={item.publishedAt} listed={item.dateKind === "listed"} />
      </span>
    </p>
  );
}

/** The one thing to do with a post, in their "Listen" pill: white, a hairline ring (the rubric's
 * red when the incident asks something of customers), the verb with its icon. */
export function ActionButton({ item, size = "md", className }: { item: FeedItem; size?: "md" | "lg"; className?: string }) {
  const act = useAct();
  const done = act.handled.includes(item.id);
  const verb = verbFor(item, act.followed(item));
  const asks = item.verdict?.level === "act_now" || item.verdict?.level === "worth_checking";
  const cls = cn("ny-pill relative z-[1] max-w-full", size === "md" && "min-h-9 px-3.5 text-[12px]", className);
  if (done)
    return (
      <button type="button" onClick={() => act.run(item)} className={cls} data-slot="action" data-done="">
        <Check aria-hidden className="size-4 flex-none" strokeWidth={2} />
        Done
      </button>
    );
  if (verb.kind === "read")
    return (
      <Link href={`/events/${item.id}`} className={cls} data-slot="action">
        <verb.Icon aria-hidden className="size-4 flex-none" strokeWidth={1.75} />
        {verb.label}
      </Link>
    );
  const label = verb.kind === "steps" && verb.label !== "Update now" && item.firstStep && size === "lg" ? item.firstStep : verb.label;
  return (
    <button type="button" onClick={() => act.run(item)} className={cls} data-slot="action" data-verb={verb.kind} data-asks={asks || undefined}>
      <verb.Icon aria-hidden className="size-4 flex-none" strokeWidth={1.75} />
      <span className="line-clamp-2 text-left">{label}</span>
    </button>
  );
}

/** A column card (their "smart item"). */
export function Poster({ item }: { item: FeedItem }) {
  const act = useAct();
  const done = act.handled.includes(item.id);
  const title = titleOf(item);
  const dek = dekOf(item);
  const id = `card-${item.id}-headline`;
  return (
    <article aria-labelledby={id} className="card relative flex h-full flex-col" data-slot="story-tile" data-handled={done || undefined}>
      <Link href={`/events/${item.id}`} className="ny-link flex flex-col">
        <span className="hst-tile relative block aspect-[4/3] overflow-hidden bg-(--ny-rule)" data-handled={done || undefined}>
          <PostPicture item={item} morph cover photoFirst className="absolute inset-0 h-full rounded-none" />
          {done && <HandledStamp />}
        </span>
        {item.verdict && <VerdictWord level={item.verdict.level} className="mt-4" />}
        <h3 id={id} className={cn("ny-text ny-hed text-[22px] leading-[28px] text-(--ny-ink)", item.verdict ? "mt-1" : "mt-4")}>
          {title.text}
        </h3>
      </Link>
      {dek && (
        <p className="ny-text mt-2 line-clamp-4 text-[17px] leading-[24px] text-(--ny-dek)" data-slot="dek">
          {dek}
        </p>
      )}
      <Byline item={item} className="mt-2" />
      <div className="mt-3 flex items-center gap-1">
        <ActionButton item={item} />
        <button type="button" onClick={() => act.share(item)} aria-label="Share" title="Share" className="relative z-[1] grid size-9 place-items-center rounded-full text-(--ny-dek) hover:text-(--ny-ink)" data-slot="share">
          <Share2 aria-hidden className="size-4" strokeWidth={1.5} />
        </button>
      </div>
    </article>
  );
}

/** Their lead story ("focus unit"): the words centred in one half, the picture in the other.
 * `flip` puts the picture on the left; `square` uses their feature unit's square picture instead
 * of the lead's 2:3; `dark` sets it in their black band. */
export function Featured({ item, note, flip = false, square = false, dark = false }: { item: FeedItem; note: string; flip?: boolean; square?: boolean; dark?: boolean }) {
  const title = titleOf(item);
  const dek = dekOf(item);
  const act = useAct();
  const done = act.handled.includes(item.id);
  return (
    <article aria-labelledby={`hero-${item.id}-headline`} className="grid grid-cols-[minmax(0,1fr)] items-center gap-8 lg:grid-cols-2 lg:gap-0" data-slot={note === "lead" ? "hero" : "feature"}>
      <div className={cn("flex min-w-0 justify-center px-6 max-[359px]:px-3 lg:px-10", flip && "lg:order-2")}>
        <div className="flex w-full max-w-[500px] flex-col items-center text-center">
          {item.verdict && <VerdictWord level={item.verdict.level} className={cn("mb-2", dark && "text-[#f5f5f5]")} />}
          <h2 id={`hero-${item.id}-headline`} className={cn("ny-display text-[28px] leading-[32px] lg:text-[36px] lg:leading-[40px]", dark ? "text-white" : "text-(--ny-ink)")}>
            <Link href={`/events/${item.id}`} className="hover:underline hover:decoration-1 hover:underline-offset-4">
              {title.text}
            </Link>
          </h2>
          {dek && (
            <p className={cn("ny-text mt-4 text-[19px] leading-[26px] lg:text-[21px] lg:leading-[28px]", dark ? "text-[#e5e5e5]" : "text-(--ny-dek)")} data-slot={note === "lead" ? "hero-what" : "feature-what"}>
              {dek}{" "}
              <span className={cn("ny-byline text-[17px] lg:text-[19px]", dark && "text-white")}>{aboutOf(item)}</span>
            </p>
          )}
          <p className={cn("ny-ui mt-2 text-[12px] leading-4", dark ? "text-[#a2a2a2]" : "text-(--ny-dek)")} data-slot={note === "lead" ? "hero-note" : "feature-note"}>
            {item.because?.[0] ? `You use ${item.because[0].name}` : "Reported by " + item.publisher} · <ItemDate iso={item.publishedAt} listed={item.dateKind === "listed"} />
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <ActionButton item={item} size="lg" />
            <button type="button" onClick={() => act.share(item)} className={cn("ny-pill", dark && "border-white/30 bg-transparent text-white")} data-slot="share">
              <Share2 aria-hidden className="size-4" strokeWidth={1.5} />
              Share
            </button>
          </div>
        </div>
      </div>
      <div className={cn("flex min-w-0 justify-center px-6 max-[359px]:px-3 lg:px-0", flip && "lg:order-1")}>
        <Link href={`/events/${item.id}`} tabIndex={-1} aria-hidden className={cn("hst-tile relative block w-full overflow-hidden bg-(--ny-rule)", square ? "aspect-square max-w-[584px]" : "aspect-[2/3] max-w-[488px]")} data-handled={done || undefined}>
          <PostPicture item={item} eager morph cover photoFirst className="absolute inset-0 h-full rounded-none" />
          {done && <HandledStamp />}
        </Link>
      </div>
    </article>
  );
}
