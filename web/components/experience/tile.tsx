"use client";
// A story tile in Home's rows and the hero's action (the Home prototype, round 2, 2026-12-03).
// After Security Affairs' clarity (the owner prefers it to BleepingComputer): one picture at one
// ratio, one coloured label on it, the headline, one meta line, and one filled button that is the
// thing to do. The verdict's own hue is the only colour on a tile besides the picture, as a solid
// fill (never a tint). Everything else (the publisher's headline, responses, comments) is in the
// sheet the button opens.
import { Check, Share2, ThumbsUp } from "lucide-react";
import Link from "next/link";

import { HandledStamp } from "@/components/bencho-pro/handled-stamp";
import { useAct, verbFor } from "@/components/experience/act";
import { RollingNumber } from "@/components/experience/rolling-number";
import { CompanyAvatar } from "@/components/feed/company-avatar";
import { ItemDate } from "@/components/feed/item-date";
import { PostPicture } from "@/components/posts/post-picture";
import type { VerdictLevel } from "@/lib/api";
import type { FeedItem } from "@/lib/feed";
import { VERDICT } from "@/lib/incident";
import { photoOf, plainKind } from "@/lib/post";
import { cn } from "@/lib/utils";

/** The site's own plain words for a post when it has them (AI ones labelled), else the headline. */
export function titleOf(item: FeedItem): { text: string; ai: boolean } {
  if (item.release) return { text: item.release.summary, ai: false };
  if (item.plainSummary) return { text: item.plainSummary, ai: false };
  return { text: item.headline, ai: false };
}

/** A verdict as a small chip, told apart by shape, icon, label and weight, never by hue alone
 * (the owner's colour scheme, 2026-12-03): Act now filled #950101 with white words; Worth
 * checking outlined in the same red; No action needed outlined in ink; Not enough known yet
 * dashed grey. On a picture each sits on the page's own ground, so it reads over any photo. */
const CHIP: Record<VerdictLevel, string> = {
  act_now: "bg-(--c-action) text-white font-bold",
  worth_checking: "bg-raised text-(--c-verdict-check) font-bold shadow-[inset_0_0_0_1.5px_var(--c-verdict-check)]",
  no_action: "bg-raised text-ink font-medium shadow-[inset_0_0_0_1.5px_var(--c-ink)]",
  not_enough_known: "bg-raised text-ink-2 font-medium border border-dashed border-ink-3",
};

/** What a post is about, in a few words: who was hit, else the product involved, else the
 * organisation. From fields the API already sends; nothing stored is rewritten. */
export function subjectOf(item: FeedItem): string | null {
  return item.victims?.[0]?.name ?? item.products?.[0] ?? item.organization ?? null;
}

/** A post's title as shown on Home: led by what it is about, so cards whose sentences open alike
 * ("Attackers are already using a flaw…") differ in their first words (the lead's review,
 * 2026-12-03). The subject is not repeated when the sentence already opens with it. */
export function SubjectTitle({ item }: { item: FeedItem }) {
  const text = titleOf(item).text;
  const subject = subjectOf(item);
  if (!subject || text.slice(0, subject.length + 12).toLowerCase().includes(subject.toLowerCase())) return <>{text}</>;
  // "Attackers are…" reads on as "attackers are…"; an acronym or a name keeps its capital
  const rest = /^[A-Z][a-z]/.test(text) ? text[0].toLowerCase() + text.slice(1) : text;
  return (
    <>
      <span data-slot="subject">{subject}</span>
      <span className="font-medium">: {rest}</span>
    </>
  );
}

export function Chip({ level, className }: { level: VerdictLevel; className?: string }) {
  const v = VERDICT[level];
  const Icon = v.icon;
  return (
    <span className={cn("inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-[0.75rem] leading-4", CHIP[level], className)} data-slot="verdict-chip" data-level={level}>
      <Icon aria-hidden className="size-3.5" strokeWidth={2.5} />
      {v.label}
    </span>
  );
}

/** The one thing to do with a post: a filled #950101 button when the incident asks something of
 * customers, a black one otherwise; done is a black tick (white in the dark), never a hue. */
export function ActionButton({ item, size = "md", className }: { item: FeedItem; size?: "md" | "lg"; className?: string }) {
  const act = useAct();
  const done = act.handled.includes(item.id);
  const verb = verbFor(item, act.followed(item));
  const asks = item.verdict?.level === "act_now" || item.verdict?.level === "worth_checking";
  const base = cn(
    "act-btn inline-flex min-w-0 items-center justify-center gap-2 rounded-full font-bold transition-[scale,background-color] duration-(--motion-fast) active:scale-[0.98]",
    size === "lg" ? "h-12 px-6 text-[0.9375rem]" : "h-10 px-4 text-[0.875rem]",
    className,
  );
  if (done)
    return (
      <button type="button" onClick={() => act.run(item)} className={cn(base, "border-[1.5px] border-ink bg-raised text-ink")} data-slot="action" data-done="">
        <Check aria-hidden className="size-4" strokeWidth={2.75} />
        Done
      </button>
    );
  if (verb.kind === "read")
    return (
      <Link href={`/events/${item.id}`} className={cn(base, "bg-ink text-background")} data-slot="action">
        <verb.Icon aria-hidden className="size-4" strokeWidth={2.25} />
        {verb.label}
      </Link>
    );
  const label = verb.kind === "steps" && verb.label !== "Update now" && item.firstStep && size === "lg" ? item.firstStep : verb.label;
  return (
    <button
      type="button"
      onClick={() => act.run(item)}
      className={cn(base, verb.label === "Following" ? "border border-rule bg-raised text-ink" : asks ? "bg-(--c-action) text-white" : "bg-ink text-background")}
      data-slot="action"
      data-verb={verb.kind}
    >
      <verb.Icon aria-hidden className="size-4 flex-none" strokeWidth={2.25} />
      <span className="truncate">{label}</span>
    </button>
  );
}

export function StoryTile({ item }: { item: FeedItem }) {
  const act = useAct();
  const done = act.handled.includes(item.id);
  const because = item.because?.[0];
  const useful = item.reactions?.useful ?? 0;
  const id = `tile-${item.id}-headline`;
  return (
    <article aria-labelledby={id} className="flex h-full min-w-0 flex-col overflow-hidden rounded-[18px] border border-rule bg-raised" data-slot="story-tile" data-handled={done || undefined}>
      <div className={cn("hst-tile relative", done && "opacity-80")} data-handled={done || undefined}>
        <PostPicture item={item} className="aspect-[4/3] rounded-none" />
        {item.verdict && <Chip level={item.verdict.level} className="absolute top-3 left-3" />}
        {item.logo && photoOf(item) && (
          <span className="absolute bottom-3 left-3 rounded-full bg-white p-0.5 shadow-[0_1px_2px_rgb(0_0_0/0.2)]">
            <CompanyAvatar organization={item.logo.title} logo={item.logo} size="sm" />
          </span>
        )}
        {done && <HandledStamp />}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <h3 id={id} className="line-clamp-3 text-[1.0625rem] leading-[1.4375rem] font-bold tracking-[-0.01em] text-ink">
          <Link href={`/events/${item.id}`} className="hover:underline hover:decoration-1 hover:underline-offset-4">
            <SubjectTitle item={item} />
          </Link>
        </h3>
        <p className="line-clamp-1 text-[0.8125rem] leading-[1.125rem] text-ink-3" data-slot="tile-meta">
          {because ? (
            <span className="font-medium text-ink-2">You use {because.name}</span>
          ) : (
            <>
              {plainKind(item.eventType ?? null) ?? item.publisher} · <ItemDate iso={item.publishedAt} listed={item.dateKind === "listed"} />
            </>
          )}
        </p>
        <div className="mt-auto flex items-center gap-1 pt-3">
          <ActionButton item={item} className="flex-1" />
          <button type="button" onClick={() => act.share(item)} aria-label="Share" title="Share" className="grid size-10 flex-none place-items-center rounded-full text-ink-2 hover:bg-[color-mix(in_srgb,var(--c-ink)_6%,transparent)] hover:text-ink" data-slot="share">
            <Share2 aria-hidden className="size-[18px]" strokeWidth={1.75} />
          </button>
          {useful > 0 && (
            <span className="inline-flex h-10 flex-none items-center gap-1 px-1.5 text-[0.8125rem] text-ink-3" title="Marked useful" data-slot="useful-count">
              <ThumbsUp aria-hidden className="size-4" strokeWidth={1.75} />
              <RollingNumber value={useful} />
            </span>
          )}
        </div>
      </div>
    </article>
  );
}

/** The one featured incident: its picture on the larger part, and beside it on the page's own
 * surface the plain headline, the verdict chip and one button (after the owner's "Open"
 * reference: one item, one action). The verdict's hue is a thin edge, the chip and the button,
 * never the ground (the owner, 2026-12-03: "do you seriously think this looks good. the orange?").
 * Home only features an incident that has a real picture. */
export function HeroStory({ item, note }: { item: FeedItem; note: string }) {
  const act = useAct();
  const done = act.handled.includes(item.id);
  return (
    <article aria-labelledby={`hero-${item.id}-headline`} className="grid overflow-hidden rounded-[22px] border border-rule bg-raised md:grid-cols-[7fr_5fr]" data-slot="hero">
      <div className="hst-tile relative" data-handled={done || undefined}>
        <PostPicture item={item} eager morph className="aspect-[16/9] h-full rounded-none md:aspect-auto md:min-h-[360px]" />
        {done && <HandledStamp />}
      </div>
      <div className="verdict relative flex flex-col gap-3 p-6 sm:p-8" data-level={item.verdict?.level}>
        {/* the verdict as an edge between picture and words */}
        <span aria-hidden className="absolute top-0 left-0 h-[3px] w-full bg-(--verdict) md:h-full md:w-[3px]" />
        <p className="text-[0.8125rem] leading-[1.125rem] font-medium text-ink-3" data-slot="hero-note">
          {note}
        </p>
        {item.verdict && <Chip level={item.verdict.level} className="self-start" />}
        <h2 id={`hero-${item.id}-headline`} className="line-clamp-4 text-[1.375rem] leading-[1.8125rem] font-bold tracking-[-0.02em] text-balance text-ink sm:text-[1.625rem] sm:leading-[2.125rem]">
          <Link href={`/events/${item.id}`} className="hover:underline hover:decoration-1 hover:underline-offset-4">
            <SubjectTitle item={item} />
          </Link>
        </h2>
        {item.firstStep && (
          <p className="text-[0.9375rem] leading-[1.375rem] text-ink-2">
            First step: <span className="font-bold text-ink">{item.firstStep}</span>
          </p>
        )}
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
          <ActionButton item={item} size="lg" />
          <button type="button" onClick={() => act.share(item)} className="inline-flex h-12 items-center gap-2 rounded-full px-4 text-[0.9375rem] font-medium text-ink-2 hover:bg-[color-mix(in_srgb,var(--c-ink)_6%,transparent)] hover:text-ink">
            <Share2 aria-hidden className="size-4" strokeWidth={1.75} />
            Share
          </button>
        </div>
      </div>
    </article>
  );
}
