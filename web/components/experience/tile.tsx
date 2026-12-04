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
import { plainKind } from "@/lib/post";
import { cn } from "@/lib/utils";

/** The verdict's solid ground: the deep end of its hue, white words on it (DESIGN.md tile tokens). */
export const GROUND: Record<VerdictLevel | "none", string> = {
  act_now: "var(--c-tile-act, #a14a07)",
  worth_checking: "var(--c-tile-check, #5b33a8)",
  no_action: "var(--c-tile-clear, #1b6b3e)",
  not_enough_known: "var(--c-tile-none, #262b35)",
  none: "var(--c-tile-none, #262b35)",
};

/** The site's own plain words for a post when it has them (AI ones labelled), else the headline. */
export function titleOf(item: FeedItem): { text: string; ai: boolean } {
  if (item.release) return { text: item.release.summary, ai: false };
  if (item.plainSummary) return { text: item.plainSummary, ai: false };
  return { text: item.headline, ai: false };
}

export function Chip({ level, className }: { level: VerdictLevel; className?: string }) {
  const v = VERDICT[level];
  const Icon = v.icon;
  return (
    <span
      className={cn("inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-[0.75rem] leading-4 font-bold text-white", className)}
      style={{ background: GROUND[level] }}
      data-slot="verdict-chip"
      data-level={level}
    >
      <Icon aria-hidden className="size-3.5" strokeWidth={2.5} />
      {v.label}
    </span>
  );
}

/** The one thing to do with a post, as a filled button in its verdict's colour. */
export function ActionButton({ item, size = "md", className }: { item: FeedItem; size?: "md" | "lg"; className?: string }) {
  const act = useAct();
  const done = act.handled.includes(item.id);
  const verb = verbFor(item, act.followed(item));
  const ground = GROUND[item.verdict?.level ?? "none"];
  const base = cn(
    "act-btn inline-flex min-w-0 items-center justify-center gap-2 rounded-full font-bold transition-[scale,background-color] duration-(--motion-fast) active:scale-[0.98]",
    size === "lg" ? "h-12 px-6 text-[0.9375rem]" : "h-10 px-4 text-[0.875rem]",
    className,
  );
  if (done)
    return (
      <button type="button" onClick={() => act.run(item)} className={cn(base, "bg-(--c-done) text-white")} data-slot="action" data-done="">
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
      className={cn(base, verb.label === "Following" ? "border border-rule bg-raised text-ink" : "text-white")}
      style={verb.label === "Following" ? undefined : { background: ground }}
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
  const title = titleOf(item);
  const because = item.because?.[0];
  const useful = item.reactions?.useful ?? 0;
  const id = `tile-${item.id}-headline`;
  return (
    <article aria-labelledby={id} className="flex h-full min-w-0 flex-col overflow-hidden rounded-[18px] border border-rule bg-raised" data-slot="story-tile" data-handled={done || undefined}>
      <div className={cn("hst-tile relative", done && "opacity-80")} data-handled={done || undefined}>
        <PostPicture item={item} className="aspect-[4/3] rounded-none" />
        {item.verdict && <Chip level={item.verdict.level} className="absolute top-3 left-3" />}
        {item.logo && (
          <span className="absolute bottom-3 left-3 rounded-full bg-white p-0.5 shadow-[0_1px_2px_rgb(0_0_0/0.2)]">
            <CompanyAvatar organization={item.logo.title} logo={item.logo} size="sm" />
          </span>
        )}
        {done && <HandledStamp />}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <h3 id={id} className="line-clamp-3 text-[1.0625rem] leading-[1.4375rem] font-bold tracking-[-0.01em] text-ink">
          <Link href={`/events/${item.id}`} className="hover:underline hover:decoration-1 hover:underline-offset-4">
            {title.text}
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

/** The one featured incident: its picture on one half, its verdict's solid ground on the other
 * with the plain headline and one button (after the owner's "Open" reference: one item, one
 * action). */
export function HeroStory({ item, note, compact = false }: { item: FeedItem; note: string; compact?: boolean }) {
  const title = titleOf(item);
  const level = item.verdict?.level ?? "none";
  const act = useAct();
  const done = act.handled.includes(item.id);
  return (
    // with no picture, one band in the verdict's colour with the organisation's mark, never half a
    // block left empty (the lead's review, 2026-12-03)
    <article aria-labelledby={`hero-${item.id}-headline`} className={cn("grid overflow-hidden rounded-[22px]", !compact && "md:grid-cols-[7fr_5fr]")} data-slot="hero" data-compact={compact || undefined}>
      {!compact && (
        <div className="hst-tile relative" data-handled={done || undefined}>
          <PostPicture item={item} eager morph className="aspect-[16/9] h-full rounded-none md:aspect-auto md:min-h-[360px]" />
          {done && <HandledStamp />}
        </div>
      )}
      <div className={cn("hst-tile relative flex flex-col gap-3 p-6 text-white sm:p-8", compact && "sm:py-7")} style={{ background: GROUND[level] }} data-handled={(compact && done) || undefined}>
        <p className="flex items-center gap-2 text-[0.8125rem] leading-[1.125rem] font-medium text-white/85" data-slot="hero-note">
          {compact && item.logo && (
            <span className="rounded-full bg-white p-0.5">
              <CompanyAvatar organization={item.logo.title} logo={item.logo} size="sm" />
            </span>
          )}
          {note}
        </p>
        {item.verdict && (
          <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-white px-2.5 py-1 text-[0.75rem] leading-4 font-bold" style={{ color: GROUND[level] }}>
            {item.verdict.label}
          </span>
        )}
        <h2 id={`hero-${item.id}-headline`} className="line-clamp-4 text-[1.375rem] leading-[1.8125rem] font-bold tracking-[-0.02em] text-balance sm:text-[1.625rem] sm:leading-[2.125rem]">
          <Link href={`/events/${item.id}`} className="hover:underline hover:decoration-1 hover:underline-offset-4">
            {title.text}
          </Link>
        </h2>
        {item.firstStep && (
          <p className="text-[0.9375rem] leading-[1.375rem] text-white/90">
            First step: <span className="font-bold text-white">{item.firstStep}</span>
          </p>
        )}
        <div className="mt-auto flex flex-wrap items-center gap-3 pt-4">
          <HeroButton item={item} />
          <button type="button" onClick={() => act.share(item)} className="inline-flex h-12 items-center gap-2 rounded-full px-4 text-[0.9375rem] font-medium text-white hover:bg-white/10">
            <Share2 aria-hidden className="size-4" strokeWidth={1.75} />
            Share
          </button>
        </div>
        {compact && done && <HandledStamp />}
      </div>
    </article>
  );
}

/** On the hero's coloured half the button is white with the hue in its words. */
function HeroButton({ item }: { item: FeedItem }) {
  const act = useAct();
  const done = act.handled.includes(item.id);
  const verb = verbFor(item, act.followed(item));
  const ground = GROUND[item.verdict?.level ?? "none"];
  const cls = "act-btn inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-[0.9375rem] font-bold transition-[scale] duration-(--motion-fast) active:scale-[0.98]";
  if (verb.kind === "read" && !done)
    return (
      <Link href={`/events/${item.id}`} className={cls} style={{ color: ground }} data-slot="action">
        <verb.Icon aria-hidden className="size-4" strokeWidth={2.25} />
        {verb.label}
      </Link>
    );
  const Icon = done ? Check : verb.Icon;
  return (
    <button type="button" onClick={() => act.run(item)} className={cls} style={{ color: done ? "var(--c-done, #0f766e)" : ground }} data-slot="action" data-verb={verb.kind}>
      <Icon aria-hidden className="size-4" strokeWidth={2.25} />
      {done ? "Done" : verb.kind === "steps" ? "See the steps" : verb.label}
    </button>
  );
}
