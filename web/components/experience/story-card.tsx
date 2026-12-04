"use client";
// A story card in Home's feed (the Home prototype, 2026-12-03). In order: the picture or brand
// tile across the card's full width; a small verdict chip in its hue (never a giant verdict
// word); the site's plain summary as the headline, with the publisher's own headline as a small
// source line under it; the one step to take; one row of actions (Done, Share, responses with
// their real counts). Security words in the summary open a one-sentence explanation in place.
// A labelled, inert place for comments waits for the comments API (claude/comments-api); no
// endpoint is called for it. The card develops as it reaches the screen (Bencho "Load cards").
//
// Nothing here says a reader was affected: the verdict is for the organisation's customers in
// general, and Done means the reader marked the incident done, not that they are safe.
import { Check, ListChecks, MessageSquare, Share2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Develop } from "@/components/bencho-pro/develop";
import { CompanyAvatar } from "@/components/feed/company-avatar";
import { ItemDate } from "@/components/feed/item-date";
import { AiLabel } from "@/components/feed/story-parts";
import { RollingNumber } from "@/components/experience/rolling-number";
import { VerdictTag } from "@/components/incident/verdict-tag";
import { PostPicture } from "@/components/posts/post-picture";
import { WithTerms } from "@/components/terms/term";
import type { ReactionKind } from "@/lib/api";
import { eventPath, hasEventPage } from "@/lib/event";
import type { FeedItem } from "@/lib/feed";
import { REACTIONS } from "@/lib/incident";
import { cn } from "@/lib/utils";

/** The site's own plain words for what happened, when it has them: a release's summary, a
 * sentence written by fixed rules, or the AI summary (labelled). A publisher's excerpt is not
 * one: the card then leads with the publisher's headline. */
export function plainOf(item: FeedItem): { text: string; ai: boolean } | null {
  if (item.release) return { text: item.release.summary, ai: false };
  if (item.plainSummary) return { text: item.plainSummary, ai: false };
  if (item.summary) return { text: item.summary, ai: true };
  return null;
}

/** The responses shown on a card, after Done: the owner's "Useful" first. */
const RESPONSES: ReactionKind[] = ["useful", "thanks", "surprised"];

const action =
  "inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[0.8125rem] leading-5 font-medium transition-colors duration-(--motion-fast) pointer-coarse:h-11";

export function StoryCard({
  item,
  handled,
  onDone,
  onShare,
  canRespond,
  respond,
}: {
  item: FeedItem;
  /** The reader marked it done (kept in this browser, and as a "done" response when signed in). */
  handled: boolean;
  onDone: (item: FeedItem, done: boolean) => void;
  onShare: (item: FeedItem) => void;
  /** Signed in: responses can be given; signed out, the counts are shown to everyone. */
  canRespond: boolean;
  respond: (item: FeedItem, kind: ReactionKind, on: boolean) => Promise<Record<ReactionKind, number> | null>;
}) {
  const plain = plainOf(item);
  const href = hasEventPage(item.id) ? eventPath(item.id) : undefined;
  const id = `story-${item.id}-headline`;
  const [counts, setCounts] = useState(item.reactions ?? null);
  const [mine, setMine] = useState<ReactionKind[]>([]);
  const [hint, setHint] = useState(false);
  const because = item.because?.[0];

  const toggle = async (kind: ReactionKind) => {
    if (!canRespond) return setHint(true);
    const on = !mine.includes(kind);
    setMine((m) => (on ? [...m, kind] : m.filter((k) => k !== kind)));
    if (counts) setCounts({ ...counts, [kind]: Math.max(0, counts[kind] + (on ? 1 : -1)) });
    const answer = await respond(item, kind, on);
    if (answer) setCounts(answer);
  };

  const done = counts?.done ?? 0;
  return (
    <Develop as="article" aria-labelledby={id} data-slot="story" data-handled={handled || undefined} className="relative flex min-w-0 flex-col overflow-hidden rounded-[18px] border border-rule bg-raised">
        <PostPicture item={item} className="aspect-[16/9] rounded-none sm:aspect-[2/1]" />
        <div className="flex flex-col gap-3 p-4 sm:p-6">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5" data-develop="1">
            {item.verdict && <VerdictTag level={item.verdict.level} label={item.verdict.label} />}
            <span className="text-[0.8125rem] leading-[1.125rem] text-ink-3">
              <ItemDate iso={item.publishedAt} listed={item.dateKind === "listed"} />
            </span>
            {because && (
              <span className="inline-flex items-center gap-1.5 text-[0.8125rem] leading-[1.125rem] text-ink-2" data-slot="because">
                <CompanyAvatar organization={because.name} logo={item.logo?.title === because.name ? item.logo : null} size="sm" className="!size-[18px]" />
                You use {because.name}
              </span>
            )}
          </div>
          <div data-develop="1">
            <h3 id={id} className="line-clamp-4 text-[1.1875rem] leading-[1.625rem] font-bold tracking-[-0.012em] text-balance text-ink sm:text-[1.375rem] sm:leading-[1.875rem]">
              {plain?.ai && <AiLabel />}
              {href ? (
                <Link href={href} className="hover:underline hover:decoration-1 hover:underline-offset-4">
                  {plain ? <WithTerms text={plain.text} /> : item.headline}
                </Link>
              ) : plain ? (
                <WithTerms text={plain.text} />
              ) : (
                item.headline
              )}
            </h3>
            <p className="mt-1.5 line-clamp-2 text-[0.8125rem] leading-[1.125rem] text-ink-3" data-slot="source-line">
              <span className="font-medium text-ink-2">{item.publisher}</span>
              {plain && <>: &ldquo;{item.headline}&rdquo;</>}
            </p>
          </div>
          {item.firstStep && (
            <p className="flex gap-2 text-[0.9375rem] leading-[1.375rem] text-ink" data-slot="story-step" data-develop="2">
              <ListChecks aria-hidden className="mt-0.5 size-[18px] flex-none text-(--c-done)" strokeWidth={1.75} />
              <span>
                <span className="font-medium">First step: </span>
                {item.firstStep}
              </span>
            </p>
          )}
          <div className="-mx-1.5 mt-1 flex flex-wrap items-center gap-1" data-slot="story-actions" data-develop="3">
            <button
              type="button"
              aria-pressed={handled}
              onClick={() => onDone(item, !handled)}
              className={cn(action, handled ? "bg-(--c-done) text-white" : "bg-[color-mix(in_srgb,var(--c-ink)_6%,transparent)] text-ink hover:bg-[color-mix(in_srgb,var(--c-ink)_10%,transparent)]")}
              data-slot="done"
            >
              <Check aria-hidden className="size-4" strokeWidth={2.25} />
              {handled ? "Done" : "Mark done"}
              {done > 0 && (
                <span className={cn("tabular", handled ? "text-white/85" : "text-ink-3")} aria-label={`${done} marked done`}>
                  <RollingNumber value={done} />
                </span>
              )}
            </button>
            <button type="button" onClick={() => onShare(item)} className={cn(action, "text-ink-2 hover:bg-[color-mix(in_srgb,var(--c-ink)_6%,transparent)] hover:text-ink")} data-slot="share">
              <Share2 aria-hidden className="size-4" strokeWidth={1.75} />
              Share
            </button>
            <span aria-hidden className="mx-1 h-5 w-px bg-rule" />
            <ul aria-label="Responses" className="flex flex-wrap items-center gap-0.5">
              {REACTIONS.filter((r) => RESPONSES.includes(r.kind)).map(({ kind, label, icon: Icon }) => {
                const n = counts?.[kind] ?? 0;
                const on = mine.includes(kind);
                return (
                  <li key={kind}>
                    <button
                      type="button"
                      aria-pressed={canRespond ? on : undefined}
                      onClick={() => toggle(kind)}
                      className={cn(action, "px-2.5", on ? "text-ink" : "text-ink-3 hover:text-ink")}
                      data-reaction={kind}
                    >
                      <Icon aria-hidden className="size-4" strokeWidth={on ? 2.25 : 1.75} />
                      {label}
                      {n > 0 && <RollingNumber value={n} className="text-ink-3" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
          {hint && (
            <p role="status" className="text-[0.8125rem] leading-[1.125rem] text-ink-3">
              <Link href="/sign-in" className="text-ink-2 underline decoration-rule underline-offset-4 hover:text-ink">
                Sign in
              </Link>{" "}
              to respond. Anyone can see the counts.
            </p>
          )}
          {/* Comments open later (claude/comments-api): signed in, text only, held until approved. */}
          <div className="flex items-center gap-2 border-t border-rule pt-3 text-[0.8125rem] leading-[1.125rem] text-ink-3" data-slot="comments-slot" aria-disabled="true">
            <MessageSquare aria-hidden className="size-4 flex-none" strokeWidth={1.75} />
            <span>Comments open soon</span>
          </div>
        </div>
    </Develop>
  );
}
