"use client";
// Home's pictures with words on them (the home rebuild, 2026-12-03): the featured incident and the
// posters in the sideways rows. After the owner's references for the vibe, not the look: the
// "Open" app's one large picture with a short title and one button, and a streaming home's rows
// of posters (Netflix web on Mobbin: the picture is the poster, the title sits on it). Each names
// what it is about first (the company or product), then the plain headline, then one action.
// Pictures are held dark at rest so the white words read without a scrim (`.dim` in globals.css)
// and light up under the pointer; Home only draws these for incidents with a real picture.
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { Check, Share2 } from "lucide-react";
import Link from "next/link";
import { useRef } from "react";

import { HandledStamp } from "@/components/bencho-pro/handled-stamp";
import { useAct, verbFor } from "@/components/experience/act";
import { CompanyAvatar } from "@/components/feed/company-avatar";
import { ItemDate } from "@/components/feed/item-date";
import { PostPicture } from "@/components/posts/post-picture";
import type { VerdictLevel } from "@/lib/api";
import type { FeedItem } from "@/lib/feed";
import { VERDICT } from "@/lib/incident";
import { plainKind } from "@/lib/post";
import { cn } from "@/lib/utils";

/** The site's own plain words for a post when it has them, else the publisher's headline. */
export function titleOf(item: FeedItem): { text: string; ai: boolean } {
  if (item.release) return { text: item.release.summary, ai: false };
  if (item.plainSummary) return { text: item.plainSummary, ai: false };
  return { text: item.headline, ai: false };
}

/** What a post is about, said first: the organisation hit, else the product or its maker. */
export function aboutOf(item: FeedItem): string {
  return item.victims?.[0]?.name ?? item.organization ?? item.products?.[0] ?? item.vendor ?? item.publisher;
}

/** The line above a headline: what the post is about, unless the headline already opens with
 * it, when it says what kind of incident it is instead (never the same name twice). */
export function aboutLine(item: FeedItem, headline: string): string {
  const about = aboutOf(item);
  if (item.because?.[0]) return `You use ${item.because[0].name}`;
  if (headline.toLowerCase().startsWith(about.toLowerCase())) return plainKind(item.eventType ?? null) ?? item.publisher;
  return about;
}

/** A headline split into words that rise one after another on the first paint (after the Bencho
 * "Text rise" block, MIT: its word-at-a-time rise; done in CSS so the words are there before
 * any script runs, and simply there under reduced motion). */
export function Words({ text }: { text: string }) {
  return (
    <span className="words">
      {text.split(/\s+/).map((w, i) => (
        <span key={i} style={{ ["--w" as string]: i }}>
          {w}
          {" "}
        </span>
      ))}
    </span>
  );
}

/** A verdict as a word with its icon and, when it asks something of customers, a small solid
 * red square: told apart by icon, word and weight, never by hue alone, and never a filled box. */
export function VerdictWord({ level, onPicture = false, className }: { level: VerdictLevel; onPicture?: boolean; className?: string }) {
  const v = VERDICT[level];
  const Icon = v.icon;
  const asks = level === "act_now" || level === "worth_checking";
  return (
    <span
      className={cn(
        "label inline-flex items-center gap-1.5 text-[0.8125rem] leading-4",
        onPicture ? "text-white" : "text-ink",
        level === "act_now" ? "font-bold" : level === "not_enough_known" ? (onPicture ? "text-white/80" : "text-ink-2") : "",
        className,
      )}
      data-slot="verdict-chip"
      data-level={level}
    >
      {asks ? <span aria-hidden className={cn("size-2 flex-none", level === "act_now" ? "bg-(--c-red)" : "border-[1.5px] border-(--c-red)")} /> : <Icon aria-hidden className="size-3.5" strokeWidth={2.5} />}
      {v.label}
    </span>
  );
}

/** Kept for the pages that still import the chip by its old name. */
export const Chip = VerdictWord;

/** The one thing to do with a post: a filled #950101 button when the incident asks something of
 * customers, a plain ink one otherwise; done is an outline with a tick, never a hue. */
export function ActionButton({ item, size = "md", onPicture = false, className }: { item: FeedItem; size?: "md" | "lg"; onPicture?: boolean; className?: string }) {
  const act = useAct();
  const done = act.handled.includes(item.id);
  const verb = verbFor(item, act.followed(item));
  const asks = item.verdict?.level === "act_now" || item.verdict?.level === "worth_checking";
  const base = cn(
    "act-btn relative z-[1] inline-flex min-w-0 items-center justify-center gap-2 rounded-full font-bold transition-[scale,background-color,color] duration-(--motion-fast) active:scale-[0.96] active:bg-[#3d0000]",
    size === "lg" ? "h-14 px-7 text-[1rem]" : "h-10 px-4 text-[0.875rem]",
    className,
  );
  if (done)
    return (
      <button
        type="button"
        onClick={() => act.run(item)}
        className={cn(base, onPicture ? "border-[1.5px] border-white text-white" : "border-[1.5px] border-ink text-ink")}
        data-slot="action"
        data-done=""
      >
        <Check aria-hidden className="size-4" strokeWidth={2.75} />
        Done
      </button>
    );
  if (verb.kind === "read")
    return (
      <Link href={`/events/${item.id}`} className={cn(base, onPicture ? "bg-white text-black" : "bg-ink text-background")} data-slot="action">
        <verb.Icon aria-hidden className="size-4" strokeWidth={2.25} />
        {verb.label}
      </Link>
    );
  const label = verb.kind === "steps" && verb.label !== "Update now" && item.firstStep && size === "lg" ? item.firstStep : verb.label;
  const following = verb.label === "Following";
  return (
    <button
      type="button"
      onClick={() => act.run(item)}
      className={cn(
        base,
        following ? (onPicture ? "border-[1.5px] border-white/70 text-white" : "border-[1.5px] border-rule text-ink") : asks ? "bg-(--c-action) text-white" : onPicture ? "bg-white text-black" : "bg-ink text-background",
      )}
      data-slot="action"
      data-verb={verb.kind}
    >
      <verb.Icon aria-hidden className="size-4 flex-none" strokeWidth={2.25} />
      <span className="truncate">{label}</span>
    </button>
  );
}

/** A poster in a sideways row: the picture fills it with no border, the company and the headline
 * sit on it, and the one action slides in under the pointer or on focus (always there on touch).
 * The whole poster opens the incident, its picture carrying on into the incident page. */
export function Poster({ item }: { item: FeedItem }) {
  const act = useAct();
  const done = act.handled.includes(item.id);
  const title = titleOf(item);
  const id = `poster-${item.id}-headline`;
  return (
    <article aria-labelledby={id} className="poster group relative flex h-full flex-col" data-slot="story-tile" data-handled={done || undefined}>
      <div className="hst-tile dim relative aspect-[4/5] overflow-hidden rounded-[6px] bg-pic" data-handled={done || undefined}>
        <PostPicture item={item} morph cover className="absolute inset-0 h-full rounded-none" />
        <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-2 p-4">
          {item.verdict ? <VerdictWord level={item.verdict.level} onPicture /> : <span />}
          <span className="text-[0.75rem] leading-4 text-white/75 tabular">
            <ItemDate iso={item.publishedAt} listed={item.dateKind === "listed"} />
          </span>
        </div>
        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 p-4">
          <p className="label flex items-center gap-2 text-[0.875rem] leading-5 text-white" data-slot="about">
            {item.logo && <CompanyAvatar noLetter organization={item.logo.title} logo={item.logo} size="sm" className="ring-1 ring-white/30" />}
            <span className="truncate">{aboutLine(item, title.text)}</span>
          </p>
          <h3 id={id} className="display line-clamp-4 text-[1.5rem] leading-[1.08] text-balance text-white">
            <Link href={`/events/${item.id}`} className="outline-none after:absolute after:inset-0 after:content-[''] focus-visible:underline">
              {title.text}
            </Link>
          </h3>
          <div className="poster-act">
            <div className="flex min-h-0 items-center gap-1 overflow-hidden px-0.5 pt-2 pb-0.5">
            <ActionButton item={item} onPicture className="flex-1" />
            <button
              type="button"
              onClick={() => act.share(item)}
              aria-label="Share"
              title="Share"
              className="relative z-[1] grid size-10 flex-none place-items-center rounded-full text-white/85 hover:bg-white/15 hover:text-white"
              data-slot="share"
            >
              <Share2 aria-hidden className="size-[18px]" strokeWidth={1.75} />
            </button>
            </div>
          </div>
        </div>
        {done && <HandledStamp />}
      </div>
    </article>
  );
}

/** The one featured incident, told large: its picture across the page (unmasking once on load,
 * drifting a little as the page scrolls), the company it is about, a very large plain headline
 * and one button that is the action. Never drawn without a real picture. */
export function Featured({ item, note }: { item: FeedItem; note: string }) {
  const title = titleOf(item);
  const act = useAct();
  const done = act.handled.includes(item.id);
  const ref = useRef<HTMLElement>(null);
  const still = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], still ? ["0%", "0%"] : ["-6%", "6%"]);
  return (
    <article ref={ref} aria-labelledby={`hero-${item.id}-headline`} className="relative isolate overflow-hidden rounded-[6px]" data-slot="hero">
      <div className="unmask hst-tile dim dim-strong relative h-[min(60vh,540px)] min-h-[440px] overflow-hidden rounded-[6px] bg-pic max-sm:h-[560px]" data-handled={done || undefined}>
        <motion.div style={{ y }} className="parallax absolute -inset-y-[8%] inset-x-0">
          <PostPicture item={item} eager morph cover className="h-full rounded-none" />
        </motion.div>
        {done && <HandledStamp />}
      </div>
      <div className="absolute inset-x-0 bottom-0 flex flex-col items-start gap-4 p-6 sm:p-10 lg:max-w-[min(80%,1000px)] lg:p-10">
        <p className="enter label flex flex-wrap items-center gap-x-3 gap-y-2 text-[1rem] leading-5 text-white" style={{ ["--i" as string]: 3 }} data-slot="hero-note">
          {item.logo && <CompanyAvatar noLetter organization={item.logo.title} logo={item.logo} className="ring-1 ring-white/30" />}
          <span className="text-[1.125rem] font-bold">{aboutOf(item)}</span>
          <span className="text-white/70">{note}</span>
        </p>
        <h2 id={`hero-${item.id}-headline`} className="display text-[clamp(2.25rem,4vw,4.25rem)] leading-[0.95] text-balance text-white">
          <Link href={`/events/${item.id}`} className="hover:underline hover:decoration-2 hover:underline-offset-[0.12em]">
            <Words text={title.text} />
          </Link>
        </h2>
        <div className="enter flex flex-wrap items-center gap-x-5 gap-y-3" style={{ ["--i" as string]: 8 }}>
          <ActionButton item={item} size="lg" onPicture className="max-w-full" />
          {item.verdict && <VerdictWord level={item.verdict.level} onPicture />}
          <button type="button" onClick={() => act.share(item)} className="relative z-[1] inline-flex h-11 items-center gap-2 rounded-full px-3 text-[0.9375rem] font-medium text-white/85 hover:bg-white/15 hover:text-white" data-slot="share">
            <Share2 aria-hidden className="size-4" strokeWidth={1.75} />
            Share
          </button>
        </div>
      </div>
    </article>
  );
}
