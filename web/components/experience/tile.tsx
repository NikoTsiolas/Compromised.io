"use client";
// Home's incidents with pictures (the home rebuild, 2026-12-03): the featured one and the cards in
// the sideways rows. After the owner's main reference, The New Yorker's web pages: the picture at
// real size, the serif headline under or beside it, a short serif summary, and in the byline's
// place what the incident is about, its verdict and when (data in monospace). Words never sit on
// a picture (the finish review: publisher pictures are often logos, and a title over a wordmark
// cannot be read). Nothing sits above a headline. One action per incident.
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ArrowRight, Check, Share2 } from "lucide-react";
import Link from "next/link";
import { Fragment, useRef } from "react";

import { HandledStamp } from "@/components/bencho-pro/handled-stamp";
import { useAct, verbFor } from "@/components/experience/act";
import { CompanyAvatar } from "@/components/feed/company-avatar";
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

/** A headline whose words rise one after another inside their own line on the first paint, at
 * full ink the whole way (after the Bencho "Text rise" block, MIT; the motion review: never
 * half-visible words). In CSS, so the words are there before any script runs. */
export function Words({ text }: { text: string }) {
  return (
    <span className="words">
      {text.split(/\s+/).map((w, i) => (
        <Fragment key={i}>
          <span className="word" style={{ ["--w" as string]: i }}>
            <span>{w}</span>
          </span>{" "}
        </Fragment>
      ))}
    </span>
  );
}

/** A verdict as a word with its mark: the two that ask something of customers in the accent red
 * with a small solid (Act now) or outlined (Worth checking) square, the others in ink with their
 * icon. Told apart by mark, word and weight, never by hue alone; never a filled box. */
export function VerdictWord({ level, className }: { level: VerdictLevel; className?: string }) {
  const v = VERDICT[level];
  const Icon = v.icon;
  const asks = level === "act_now" || level === "worth_checking";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-[0.8125rem] leading-4",
        asks ? "font-bold text-(--c-action) dark:text-(--c-red)" : level === "not_enough_known" ? "text-ink-2" : "font-medium text-ink",
        className,
      )}
      data-slot="verdict-chip"
      data-level={level}
    >
      {asks ? <span aria-hidden className={cn("size-2 flex-none", level === "act_now" ? "bg-current" : "border-[1.5px] border-current")} /> : <Icon aria-hidden className="size-3.5" strokeWidth={2.25} />}
      {v.label}
    </span>
  );
}

/** Kept for the parts that still import the chip by its old name. */
export const Chip = VerdictWord;

/** The byline's place: the logo (or nothing), what the incident is about, its verdict, when. */
export function Byline({ item, className }: { item: FeedItem; className?: string }) {
  const because = item.because?.[0];
  return (
    <p className={cn("flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[0.8125rem] leading-5", className)} data-slot="about">
      {item.logo && <CompanyAvatar noLetter organization={item.logo.title} logo={item.logo} size="sm" />}
      <span className="font-bold text-ink">{because ? `You use ${because.name}` : aboutOf(item)}</span>
      {item.verdict && <VerdictWord level={item.verdict.level} />}
      <span className="data text-[0.75rem] text-ink-2">
        <ItemDate iso={item.publishedAt} listed={item.dateKind === "listed"} />
      </span>
    </p>
  );
}

/** The one thing to do with a post: a filled #950101 button when the incident asks something of
 * customers, ink otherwise; done is an outline with a tick. Square-cornered, like the reference's
 * buttons, and it wraps rather than running off a phone's edge. */
export function ActionButton({ item, size = "md", className }: { item: FeedItem; size?: "md" | "lg"; className?: string }) {
  const act = useAct();
  const done = act.handled.includes(item.id);
  const verb = verbFor(item, act.followed(item));
  const asks = item.verdict?.level === "act_now" || item.verdict?.level === "worth_checking";
  const base = cn(
    "act-btn relative z-[1] inline-flex max-w-full min-w-0 items-center justify-center gap-2 rounded-[2px] text-left font-semibold transition-[scale,background-color,color] duration-(--motion-fast) active:scale-[0.97]",
    size === "lg" ? "min-h-12 px-5 py-2.5 text-[0.9375rem] leading-5" : "min-h-10 px-4 py-2 text-[0.875rem] leading-5",
    className,
  );
  if (done)
    return (
      <button type="button" onClick={() => act.run(item)} className={cn(base, "border border-ink text-ink")} data-slot="action" data-done="">
        <Check aria-hidden className="size-4 flex-none" strokeWidth={2.5} />
        Done
      </button>
    );
  if (verb.kind === "read")
    return (
      <Link href={`/events/${item.id}`} className={cn(base, "bg-ink text-background")} data-slot="action">
        <verb.Icon aria-hidden className="size-4 flex-none" strokeWidth={2} />
        {verb.label}
      </Link>
    );
  const label = verb.kind === "steps" && verb.label !== "Update now" && item.firstStep && size === "lg" ? item.firstStep : verb.label;
  return (
    <button
      type="button"
      onClick={() => act.run(item)}
      className={cn(base, verb.label === "Following" ? "border border-rule text-ink" : asks ? "bg-(--c-action) text-white active:bg-[#3d0000]" : "bg-ink text-background")}
      data-slot="action"
      data-verb={verb.kind}
    >
      <verb.Icon aria-hidden className="size-4 flex-none" strokeWidth={2} />
      <span className="line-clamp-2">{label}</span>
    </button>
  );
}

/** A card in a sideways row (The New Yorker's "Features" columns): the picture on top at 4:3, the
 * serif headline under it, then the byline; the one action opens out under it on pointer or focus
 * (always there on touch). The whole card opens the incident, its picture carrying on into the
 * incident page. */
export function Poster({ item }: { item: FeedItem }) {
  const act = useAct();
  const done = act.handled.includes(item.id);
  const title = titleOf(item);
  const id = `card-${item.id}-headline`;
  return (
    <article aria-labelledby={id} className="card group relative flex h-full flex-col gap-3" data-slot="story-tile" data-handled={done || undefined}>
      <div className="hst-tile relative aspect-[4/3] overflow-hidden bg-pic" data-handled={done || undefined}>
        <PostPicture item={item} morph cover photoFirst className="absolute inset-0 h-full rounded-none" />
        {done && <HandledStamp />}
      </div>
      <h3 id={id} className="serif line-clamp-4 text-[1.3125rem] leading-[1.18] text-ink">
        <Link href={`/events/${item.id}`} className="outline-none after:absolute after:inset-0 after:content-['']">
          <span className="draw">{title.text}</span>
        </Link>
      </h3>
      <Byline item={item} />
      <div className="card-act">
        <div className="flex min-h-0 items-center gap-1 overflow-hidden p-0.5">
          <ActionButton item={item} />
          <button
            type="button"
            onClick={() => act.share(item)}
            aria-label="Share"
            title="Share"
            className="relative z-[1] grid size-10 flex-none place-items-center text-ink-2 hover:text-ink"
            data-slot="share"
          >
            <Share2 aria-hidden className="size-[18px]" strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </article>
  );
}

/** The featured incident, the lead story: the picture large on the left (unmasking once on load
 * and drifting a little as the page scrolls), a vertical rule, and on the ground beside it a very
 * large serif headline, the plain summary, the byline and one button. Never drawn without a real
 * picture. */
export function Featured({ item, note }: { item: FeedItem; note: string }) {
  const title = titleOf(item);
  const what = answer(item).what;
  const act = useAct();
  const done = act.handled.includes(item.id);
  const ref = useRef<HTMLElement>(null);
  const still = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], still ? ["0%", "0%"] : ["-5%", "5%"]);
  return (
    <article ref={ref} aria-labelledby={`hero-${item.id}-headline`} className="grid gap-6 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:gap-0" data-slot="hero">
      <div className="md:border-r md:border-rule md:pr-8">
        <div className="unmask hst-tile relative aspect-[4/3] overflow-hidden bg-pic md:aspect-auto md:h-full md:min-h-[420px]" data-handled={done || undefined}>
          <motion.div style={{ y }} className="parallax absolute -inset-y-[6%] inset-x-0">
            <PostPicture item={item} eager morph cover photoFirst className="h-full rounded-none" />
          </motion.div>
          {done && <HandledStamp />}
        </div>
      </div>
      <div className="flex flex-col gap-4 md:pl-8">
        <h2 id={`hero-${item.id}-headline`} className="serif text-[clamp(2rem,3.2vw,3.125rem)] leading-[1.06] text-balance text-ink">
          <Link href={`/events/${item.id}`}>
            <span className="draw">
              <Words text={title.text} />
            </span>
          </Link>
        </h2>
        {what && what.text !== title.text && (
          <p className="enter serif-text line-clamp-4 text-[1.125rem] leading-[1.5] text-ink-2" style={{ ["--i" as string]: 3 }} data-slot="hero-what">
            {what.text}
          </p>
        )}
        <div className="enter flex flex-col gap-1.5" style={{ ["--i" as string]: 4 }}>
          <Byline item={item} />
          <p className="text-[0.8125rem] leading-5 text-ink-2" data-slot="hero-note">
            {note}
          </p>
        </div>
        <div className="enter mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-2" style={{ ["--i" as string]: 5 }}>
          <ActionButton item={item} size="lg" />
          <button type="button" onClick={() => act.share(item)} className="inline-flex h-11 items-center gap-2 px-1 text-[0.875rem] font-semibold text-ink-2 hover:text-ink" data-slot="share">
            <Share2 aria-hidden className="size-4" strokeWidth={1.75} />
            Share
          </button>
          <Link href={`/events/${item.id}`} className="inline-flex h-11 items-center gap-1.5 px-1 text-[0.875rem] font-semibold text-ink-2 hover:text-ink">
            The whole incident
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        </div>
      </div>
    </article>
  );
}
