"use client";
// Home's story pieces, as Figma concept A draws them (picked by the owner 2026-12-03):
//   - the verdict pill: dark, rounded, a small mark and the word (red square for Act now, an ink
//     square for Worth checking, an outlined grey one for Not enough known yet);
//   - the one action as an underlined link with an arrow (lead and "Also this week"), or as a dark
//     button ("Latest");
//   - the lead: pill, a very large headline, the grey plain summary, the action link with the
//     source and date beside it, one rounded picture on the right;
//   - the "Also this week" card: picture on top, pill, headline, summary, action link, source.
// Headlines are the stored plain summary when there is one, else the publisher's own headline;
// never invented. Never tells a reader they are safe or hit.
import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { Fragment } from "react";

import { HandledStamp } from "@/components/bencho-pro/handled-stamp";
import { useAct, verbFor } from "@/components/experience/act";
import { ItemDate } from "@/components/feed/item-date";
import { PostPicture } from "@/components/posts/post-picture";
import type { VerdictLevel } from "@/lib/api";
import type { FeedItem } from "@/lib/feed";
import { VERDICT } from "@/lib/incident";
import { answer, photoOf } from "@/lib/post";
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

/** The grey plain summary under a headline, when there is one different from the headline: on
 * Home one or two whole sentences (the lead's review, 2026-12-03), cut at a sentence's end, or at
 * a word's when even the first sentence runs long; never mid-word. */
export function summaryOf(item: FeedItem, max = 110): string | null {
  const what = answer(item).what?.text?.trim() ?? null;
  if (!what || what === titleOf(item).text) return null;
  const sentences = what.match(/[^.!?]+[.!?]+(?=\s|$)|[^.!?]+$/g)?.map((x) => x.trim()) ?? [what];
  let out = "";
  for (const s of sentences) {
    if (!out) out = s;
    else if (out.length + 1 + s.length <= max) out += ` ${s}`;
    else break;
  }
  if (out.length <= max) return out;
  const cut = out.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:]$/, "")}…`;
}

/** Kept for parts that import it. */
export function Words({ text }: { text: string }) {
  return <Fragment>{text}</Fragment>;
}

/** A verdict's small mark: a red square (Act now), an ink square (Worth checking), an outlined
 * grey square (Not enough known yet), an ink tick (No action needed). On the pill it is drawn
 * light; in the strip, on the ground. */
export function VerdictMark({ level, onPill = false }: { level: VerdictLevel | null; onPill?: boolean }) {
  if (level === "act_now") return <span aria-hidden className={cn("size-2 flex-none rounded-[2px]", onPill ? "bg-(--qz-act)" : "bg-(--qz-act-ground)")} />;
  if (level === "worth_checking") return <span aria-hidden className={cn("size-2 flex-none rounded-[2px]", onPill ? "bg-white" : "bg-(--qz-ink)")} />;
  if (level === "not_enough_known") return <span aria-hidden className={cn("size-2 flex-none rounded-[2px] border-[1.5px]", onPill ? "border-(--qz-outline-pill)" : "border-(--qz-outline)")} />;
  // "Nothing new" and No action needed carry no mark, as drawn
  return null;
}

/** The verdict as the concept's dark pill: the mark and the word, never hue alone. */
export function VerdictWord({ level, className }: { level: VerdictLevel; className?: string }) {
  return (
    <span className={cn("inline-flex h-6 items-center gap-[7px] self-start rounded-[12px] bg-[#0e1117] pr-[11px] pl-[9px] text-[11.5px] leading-none font-semibold text-white", className)} data-slot="verdict-chip" data-level={level}>
      <VerdictMark level={level} onPill />
      {VERDICT[level].label}
    </span>
  );
}
export const Chip = VerdictWord;

/** The action's short label on Home (at most three or four words, the lead's review of the
 * concept, 2026-12-03), from its kind and its first step's own words; the whole step stays the
 * accessible name and is shown on the incident page. */
export function shortAction(item: FeedItem, followed: boolean): string {
  const verb = verbFor(item, followed);
  const step = item.firstStep ?? "";
  if (verb.kind === "follow") return followed ? "Following" : "Follow";
  if (verb.kind === "ack") return "Got it";
  if (verb.kind === "read") return "Read it";
  if (verb.kind === "share") return "Share";
  if (/^update|install|restart/i.test(step)) return "Update now";
  // a step that asks for a new password (not one naming a product such as 1Password)
  if (/\b(change|reset|new)\b[^.]*\bpassword|\bpasskey/i.test(step)) return "Change password";
  if (/statement|bank|card|payment/i.test(step)) return "Check statements";
  if (/scam|phish|link|message|email/i.test(step)) return "Watch for scams";
  if (/notice|letter/i.test(step)) return "Watch for a notice";
  if (/two-factor|2fa|sign-in|login/i.test(step)) return "Secure sign-in";
  return "Check it";
}

/** The action's words: the short label, with the whole first step as its accessible name. */
function actionLabel(item: FeedItem, followed: boolean) {
  const verb = verbFor(item, followed);
  const full = verb.kind === "steps" && item.firstStep ? item.firstStep : verb.label;
  return { verb, label: shortAction(item, followed), full };
}

/** The label with its arrow, the last word and the arrow kept on one line. */
function Tail({ text }: { text: string }) {
  const words = text.split(" ");
  const last = words.pop();
  return (
    <>
      {words.length > 0 && `${words.join(" ")} `}
      <span className="whitespace-nowrap">
        {last}
        {"\u00a0"}
        <ArrowRight aria-hidden className="inline size-4 align-[-3px]" strokeWidth={2} />
      </span>
    </>
  );
}

/** The one action as the concept's underlined link with an arrow. */
export function ActionLink({ item, className }: { item: FeedItem; className?: string }) {
  const act = useAct();
  const done = act.handled.includes(item.id);
  const { verb, label, full } = actionLabel(item, act.followed(item));
  const cls = cn("relative z-[1] inline whitespace-nowrap text-left text-[14px] leading-[18px] font-semibold text-(--qz-ink) underline decoration-1 underline-offset-[3px]", className);
  if (done)
    return (
      <button type="button" onClick={() => act.run(item)} className={cls} data-slot="action" data-done="">
        <Check aria-hidden className="qz-tick inline size-4 align-[-3px]" strokeWidth={2.5} /> Done
      </button>
    );
  if (verb.kind === "read")
    return (
      <Link href={`/events/${item.id}`} className={cls} aria-label={full} data-slot="action">
        <Tail text={label} />
      </Link>
    );
  return (
    <button type="button" onClick={() => act.run(item)} className={cls} aria-label={full} data-slot="action" data-verb={verb.kind}>
      <Tail text={label} />
    </button>
  );
}

/** The one action as the concept's dark button ("Latest" rows). */
export function ActionButton({ item, className }: { item: FeedItem; size?: "md" | "lg"; className?: string }) {
  const act = useAct();
  const done = act.handled.includes(item.id);
  const { verb, label, full } = actionLabel(item, act.followed(item));
  const cls = cn("relative z-[1] inline-flex max-w-full items-center justify-center gap-1.5 self-start whitespace-nowrap rounded-[6px] px-[17px] py-[13px] text-left text-[13.5px] leading-none font-semibold", done ? "border border-(--qz-ink) text-(--qz-ink)" : "bg-[#0e1117] text-white", className);
  if (done)
    return (
      <button type="button" onClick={() => act.run(item)} className={cls} data-slot="action" data-done="">
        <Check aria-hidden className="qz-tick size-4" strokeWidth={2.5} /> Done
      </button>
    );
  if (verb.kind === "read")
    return (
      <Link href={`/events/${item.id}`} className={cls} aria-label={full} data-slot="action">
        {label}
      </Link>
    );
  return (
    <button type="button" onClick={() => act.run(item)} className={cls} aria-label={full} data-slot="action" data-verb={verb.kind}>
      {label}
    </button>
  );
}

/** "Source · date · Image: publisher": the meta line beside or under an action. */
export function Source({ item, image = false, lead = false, className }: { item: FeedItem; image?: boolean; lead?: boolean; className?: string }) {
  const outlets = [...new Set(item.sources.map((s) => s.publisher))];
  const shown = outlets.slice(0, 2).join(", ");
  return (
    <span className={cn("text-[13px] leading-[18px] text-(--qz-meta)", className)} data-slot="source-line">
      {lead && <span className="mx-[10px]">·</span>}
      {shown || item.publisher} · <ItemDate iso={item.publishedAt} listed={item.dateKind === "listed"} />
      {image && photoOf(item)?.publisher ? ` · Image: ${photoOf(item)!.publisher}` : ""}
    </span>
  );
}

/** The rounded picture, filling its frame; the real logo large on the neutral area when the
 * incident has no picture (PostPicture's own tile). */
function Picture({ item, className, eager = false }: { item: FeedItem; className: string; eager?: boolean }) {
  const done = useAct().handled.includes(item.id);
  return (
    <Link href={`/events/${item.id}`} tabIndex={-1} aria-hidden className={cn("qz-pic hst-tile relative block overflow-hidden bg-(--qz-pic)", className)} data-handled={done || undefined}>
      <PostPicture item={item} eager={eager} morph cover photoFirst className="absolute inset-0 h-full rounded-none bg-(--qz-pic)" />
      {done && <HandledStamp />}
    </Link>
  );
}
export { Picture };

/** The lead story. */
export function Featured({ item }: { item: FeedItem; note?: string }) {
  const title = titleOf(item);
  const summary = summaryOf(item, 78);
  return (
    <article aria-labelledby={`hero-${item.id}-headline`} className="qz-story grid gap-[22px] lg:grid-cols-[576px_543px] lg:gap-[39px]" data-slot="hero">
      <div className="flex min-w-0 flex-col max-lg:order-1">
        {item.verdict && <VerdictWord level={item.verdict.level} />}
        <h2 id={`hero-${item.id}-headline`} className="qz-head qz-lead qz-hed mt-[22px] text-[34px] leading-[37px] font-semibold text-(--qz-ink) lg:text-[54px] lg:leading-[56px]">
          <Link href={`/events/${item.id}`}>{title.text}</Link>
        </h2>
        {summary && (
          <p className="mt-4 line-clamp-2 text-[17px] leading-[24px] text-(--qz-text) lg:mt-[38px] lg:max-w-[446px] lg:text-[20px] lg:leading-[27px]" data-slot="hero-what">
            {summary}
          </p>
        )}
        <p className="mt-5 lg:mt-[28px]" data-slot="hero-note">
          <ActionLink item={item} />
          <Source item={item} image lead className="max-lg:hidden" />
          <Source item={item} image className="block lg:hidden" />
          {item.because?.[0] && <span className="sr-only">You use {item.because[0].name}</span>}
        </p>
      </div>
      <Picture item={item} eager className="aspect-[543/361] w-full rounded-[12px] max-lg:order-2 lg:mt-[53px] lg:rounded-[14px]" />
    </article>
  );
}

/** A card in "Also this week". */
export function Poster({ item }: { item: FeedItem }) {
  const title = titleOf(item);
  const summary = summaryOf(item, 90);
  const id = `card-${item.id}-headline`;
  return (
    <article aria-labelledby={id} className="qz-story flex flex-col" data-slot="story-tile">
      <Picture item={item} className="aspect-[358/214] w-full rounded-[10px] sm:aspect-[384/250] sm:rounded-[8px]" />
      {item.verdict && <VerdictWord level={item.verdict.level} className="mt-4" />}
      <h3 id={id} className="qz-head qz-card qz-hed mt-[11px] text-[19px] leading-[25px] font-semibold text-(--qz-ink) sm:text-[21px] sm:leading-[27px]">
        <Link href={`/events/${item.id}`}>{title.text}</Link>
      </h3>
      {summary && (
        <p className="mt-[9px] line-clamp-2 text-[14px] leading-5 text-(--qz-text)" data-slot="dek">
          {summary}
        </p>
      )}
      <p className="mt-3">
        <ActionLink item={item} className="text-[13px]" />
        <Source item={item} lead className="max-sm:hidden" />
        <Source item={item} className="mt-1 block sm:hidden" />
      </p>
    </article>
  );
}
