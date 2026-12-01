"use client";

// One incident as a post (#19), on the incident log and in the Feed alike. Bencho Pro: adapted
// from the "Cover player" block (cover-player, CoverPlayer), whose comments are kept below where
// the code they describe is kept.
//
// The owner, 2026-11-28: "make [it a] large version of this: i like how this looks it's for a
// music app obviously make it relevant to ours", then "when hovered on, the options appear like
// this" (Bencho's Action node, components/feed/corner-actions.tsx). Kept from the block: a card
// that is all picture, edge to edge, with rounded corners; on it, in frosted glass, a pill at the
// top left (a round mark and two lines) and round buttons at the top right; at the foot a title,
// two small figures at either end, a thin bar and three round buttons (back, a larger centre
// one, next); a soft dark ground top and bottom so the words read.
//
// Made relevant to ours, part by part:
// - the picture is the showing source's own photo, credited to its publisher, or the company's
//   mark on a dark ground of the same size; an attacker claim never shows a photo;
// - the pill is the company's mark, the incident's name (linking to its page) and its kind and
//   when it was first reported;
// - the round buttons are Watch (in the heart's place, no burst) and Share (a real control here,
//   where the block's was only a mark);
// - the title is the showing source's headline; the two figures are its publisher and date, and
//   "2 of 5"; the bar is a segmented indicator of which source is showing, not a scrubber (there
//   is no time to scrub); back and next step through the sources; the centre button, where play
//   was, opens that source's report at its publisher. One source: no bar, no back or next;
// - under the picture, in the page's own ink so it reads whatever the photo: the incident's
//   standing (the trust label with its score and sources, "Under investigation" when a source
//   says so, "On your watch list"), then the showing source's synopsis.
// Dropped, under the owner's "no vibe-coded" rule: the picture's drift while playing, the heart's
// pop and burst, and the ink-bloom shader (no WebGL context per post); a skip is a short
// crossfade, and nothing under reduced motion. Nothing advances on its own.
//
// Proportions: 3:2 at the centre column's width from 640px (about 860 × 573 at 1920px, 700 × 467
// at 1440px), so the post is large without a 1:1 square filling a wide screen top to bottom;
// 4:5 on phones, where 3:2 leaves no room for the foot.

/* ══ Cover player ═════════════════════════════════════════
   A square music card that is all album art (2026-11-26, after a set of
   cover-first player widgets): the art fills the card edge to edge (the
   blurred frame round it went the same day). On the art, in frosted glass: the artist at the
   top with share and heart, and at the foot the title, the time, a
   scrubber and the transport. */
import { ArrowUpRight, ChevronLeft, ChevronRight, Ellipsis, Eye, Share } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { GlideTip } from "@/components/bencho-pro/glide-tip";
import { ArrivalFade } from "@/components/bencho-pro/text-fade/arrival-fade";
import { CompanyAvatar } from "@/components/feed/company-avatar";
import { LogoMark } from "@/components/feed/logo-mark";
import { CornerActions, type CornerAction } from "@/components/feed/corner-actions";
import { LocalTime } from "@/components/feed/local-time";
import { copyWithSelection, shareOrCopy, type Outcome } from "@/components/feed/post-actions";
import { useCompanySift } from "@/components/log/company-sift";
import { lettermark } from "@/components/feed/event-tile";
import { ActionLine, AiLabel, categoryName, MediaMorph, summaryText } from "@/components/feed/story-parts";
import { Trust } from "@/components/feed/trust";
import { eventPath, hasEventPage } from "@/lib/event";
import type { FeedItem, FeedSource } from "@/lib/feed";
import { incidentName } from "@/lib/incident-log";
import { cn } from "@/lib/utils";
import { isWatched, toggleWatch, useWatchlist } from "@/lib/watchlist";

import "./source-card.css";

export function SourceCard({
  item,
  now,
  details,
  headingLevel = 3,
  page: onPage = false,
}: {
  /** The event's own page (#19): the name is its h1 and not a link, and only the incident's
   * standing sits under the picture; the page lays out the rest. */
  page?: boolean;
  item: FeedItem;
  now?: Date;
  /** The technical details (CVEs, how, who a source names), opened from the corner actions. */
  details: ReactNode;
  headingLevel?: 1 | 2 | 3;
}) {
  const sources = item.sources.length > 0 ? item.sources : [fallbackSource(item)];
  const many = sources.length > 1;
  const [at, setAt] = useState(0);
  const [failed, setFailed] = useState<Record<number, boolean>>({});
  const [loaded, setLoaded] = useState<Record<number, boolean>>({});
  // An image that settled before React attached its handlers never fires load or error again.
  const img = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const el = img.current;
    if (!el || !el.complete) return;
    const i = Number(el.dataset.at);
    if (el.naturalWidth === 0) setFailed((f) => ({ ...f, [i]: true }));
    else setLoaded((l) => ({ ...l, [i]: true }));
  }, []);
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const menuId = `incident-${item.id}-more`;
  const menuRef = useRef<HTMLUListElement>(null);
  // The touch menu: focus moves into it; Escape or a press anywhere else closes it.
  useEffect(() => {
    if (!menu) return;
    menuRef.current?.querySelector<HTMLElement>("a, button")?.focus();
    const away = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!menuRef.current?.contains(t) && !(t as Element).closest?.(".scard-more")) setMenu(false);
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
    };
  }, [menu]);
  const list = useWatchlist();
  const watched = item.organization ? isWatched(list, item.organization) : false;

  const source = sources[at];
  const claimed = item.trust?.status === "claimed";
  const name = incidentName(item);
  const page = hasEventPage(item.id) ? eventPath(item.id) : undefined;
  const headingId = `incident-${item.id}-name`;
  const H = onPage ? "h1" : headingLevel === 1 ? "h1" : headingLevel === 2 ? "h2" : "h3";
  // An attacker claim never shows a photo, whatever a source sent (a tracker's images are
  // leak-site screenshots).
  const photo = !claimed && !source.claim && !failed[at] ? (source.image ?? null) : null;
  // A release (#21: a vendor's flaws of one day, one incident) says what it holds in one plain
  // line; otherwise the incident's summary, then each report's own excerpt as it shows.
  const synopsis =
    at === 0
      ? item.release
        ? { text: item.release.summary, ai: false }
        : summaryText(item)
      : source.excerpt
        ? { text: source.excerpt, ai: false }
        : null;
  // Past a dozen reports a segment each is too thin to read: one track, filled to the place.
  const segmented = sources.length <= 12;
  const category = categoryName(item);
  // The tile's lettermark: when there is no logo, and when the logo fails to load (#20).
  const letter = (
    <span className="scard-tile-letter" aria-hidden>
      {lettermark(item.organization ?? category ?? "Security incident")}
    </span>
  );

  const step = (d: 1 | -1) => setAt((i) => (i + d + sources.length) % sources.length);

  /* touch: a sideways swipe on the picture steps; an up or down one scrolls the page */
  const swipe = useRef<{ x: number; y: number } | null>(null);

  // The corner's actions are only what the card's face does not already offer (Watch, Share,
  // the incident's page behind its name, each report behind the centre button): Details, Show
  // only this company, Copy link.
  const sift = useCompanySift();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(t);
  }, [copied]);
  const copyLink = async () => {
    const url = new URL(page ?? item.url, window.location.href).href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(copyWithSelection(url));
    }
  };
  const actions: CornerAction[] = [
    // On its own page the details are laid out below, so the corner keeps only what is not.
    ...(onPage
      ? []
      : [
          {
            id: "details",
            label: open ? "Hide details" : "Details",
            icon: "details" as const,
            pressed: open,
            onSelect: () => setOpen((o) => !o),
          },
        ]),
    ...(item.organization
      ? [
          sift
            ? {
                id: "company",
                label: `Show only ${item.organization}`,
                icon: "company" as const,
                onSelect: () => sift(item.organization!),
              }
            : {
                id: "company",
                label: `Show only ${item.organization}`,
                icon: "company" as const,
                href: `/?company=${encodeURIComponent(item.organization)}`,
              },
        ]
      : []),
    {
      id: "link",
      label: copied ? "Link copied" : "Copy link",
      icon: "link" as const,
      onSelect: () => void copyLink(),
    },
  ];

  return (
    <article
      aria-labelledby={headingId}
      data-slot="incident-card"
      data-organization={item.organization ?? undefined}
      className="flex w-full min-w-0 flex-col"
      data-release={item.release ? item.release.kind : undefined}
    >
      <CornerActions actions={actions} label={`More for ${name}`}>
        <div
          className="scard"
          data-many={many || undefined}
          onKeyDown={(e) => {
            if (!many) return;
            const t = e.target as HTMLElement;
            if (t.closest("input, textarea")) return;
            if (e.key === "ArrowRight") {
              e.preventDefault();
              step(1);
            } else if (e.key === "ArrowLeft") {
              e.preventDefault();
              step(-1);
            }
          }}
          onPointerDown={(e) => {
            if (e.pointerType === "touch") swipe.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerUp={(e) => {
            const s = swipe.current;
            swipe.current = null;
            if (!s || !many) return;
            const dx = e.clientX - s.x;
            const dy = e.clientY - s.y;
            if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
          }}
          onPointerCancel={() => (swipe.current = null)}
        >
          {/* the art: the showing source's picture, or the company's mark on a dark ground;
              a skip crossfades to the next (no drift, no bloom) */}
          <MediaMorph id={item.id}>
            <div
              className="scard-art"
              data-media={photo ? "photo" : item.logo ? "logo" : "lettermark"}
            >
              {photo ? (
                // A plain <img>: loaded by the reader's browser from the publisher, no referrer.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  ref={img}
                  key={`p${at}`}
                  data-at={at}
                  data-loaded={loaded[at] || undefined}
                  className="scard-img"
                  src={photo.url}
                  alt={`Picture from ${photo.publisher}`}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  decoding="async"
                  onError={() => setFailed((f) => ({ ...f, [at]: true }))}
                  onLoad={() => setLoaded((l) => ({ ...l, [at]: true }))}
                />
              ) : (
                <span key={`t${at}`} className="scard-tile" data-slot="tile">
                  {item.logo ? (
                    <LogoMark
                      logo={item.logo}
                      use="tile"
                      className="scard-tile-logo"
                      imageClassName="scard-tile-image"
                      fallback={letter}
                    />
                  ) : (
                    letter
                  )}
                </span>
              )}
            </div>
          </MediaMorph>
          {/* the words need ground: a soft dark at the foot and a little at the top */}
          <div className="scard-shade" aria-hidden />

          {/* top: what, and the two quick actions */}
          <div className="scard-top">
            <div className="scard-who">
              <CompanyAvatar organization={item.organization} logo={item.logo} size="sm" />
              <span className="scard-names">
                <H id={headingId} className="scard-name">
                  {page && !onPage ? <Link href={page}>{name}</Link> : name}
                </H>
                <small>
                  {category ? `${category} · ` : ""}
                  <span className="max-sm:hidden">First reported </span>
                  <LocalTime
                    iso={item.publishedAt}
                    style="short"
                    now={now}
                    className="font-mono text-[11px] whitespace-nowrap"
                  />
                </small>
              </span>
            </div>
            {item.organization && (
              <button
                type="button"
                className="scard-round"
                data-on={watched || undefined}
                aria-pressed={watched}
                aria-label={`Watch ${item.organization}`}
                title={watched ? `Watching ${item.organization}` : `Watch ${item.organization}`}
                onClick={() => toggleWatch(item.organization!)}
              >
                <Eye aria-hidden size={18} strokeWidth={watched ? 2.6 : 2} />
              </button>
            )}
            <ShareRound title={name} url={page ?? item.url} />
            {/* the corner actions for touch and narrow screens, where nothing hovers */}
            {actions.length > 0 && (
            <button
              type="button"
              className="scard-round scard-more"
              aria-expanded={menu}
              aria-controls={menuId}
              aria-label={`More for ${name}`}
              onClick={() => setMenu((m) => !m)}
            >
              <Ellipsis aria-hidden size={18} strokeWidth={2} />
            </button>
            )}
          </div>
          {menu && (
            <ul id={menuId} ref={menuRef} className="scard-menu" aria-label={`More for ${name}`}>
              {actions.map((a) => (
                <li key={a.id}>
                  {a.href ? (
                    <Link href={a.href} className="scard-menu-item">
                      {a.label}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      className="scard-menu-item"
                      aria-pressed={a.pressed}
                      onClick={() => {
                        a.onSelect?.();
                        setMenu(false);
                      }}
                    >
                      {a.label}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          {photo && <span className="scard-credit">Image: {photo.publisher}</span>}

          {/* foot: the source's headline, who and when, which of how many, the transport */}
          <div className="scard-foot">
            <p className="scard-title" key={`h${at}`}>
              {/* the report's own headline, linking to it at its publisher */}
              <a href={source.url} target="_blank" rel="noopener noreferrer">
                {/* a newly arrived post's headline fades in word by word (the owner's choice,
                    2026-11-26); a stepped-to report simply shows */}
                {at === 0 ? <ArrivalFade id={item.id} text={source.headline} /> : source.headline}
              </a>
            </p>
            <p className="scard-times">
              <span className="min-w-0 truncate">
                {source.claim ? "Attacker claim, via " : ""}
                {source.publisher}
                {" · "}
                <LocalTime
                  iso={source.publishedAt}
                  style="short"
                  now={now}
                  className="font-mono text-xs whitespace-nowrap"
                />
                {/* phones: the picture's credit here, clear of the crowded top band */}
                {photo && <span className="scard-credit-inline"> · Image: {photo.publisher}</span>}
              </span>
              {many && (
                <span className="flex-none font-mono tabular">
                  {at + 1} of {sources.length}
                </span>
              )}
            </p>
            {many && segmented && (
              <div className="scard-bar" aria-hidden>
                {sources.map((s, i) => (
                  <i key={`${s.url}${i}`} data-on={i === at || undefined} />
                ))}
              </div>
            )}
            {many && !segmented && (
              <div className="scard-track" aria-hidden>
                <i style={{ width: `${((at + 1) / sources.length) * 100}%` }} />
              </div>
            )}
            <div className="scard-transport" data-many={many || undefined}>
              {many && (
                <button
                  type="button"
                  className="scard-round"
                  onClick={() => step(-1)}
                  aria-label="Previous report"
                >
                  <ChevronLeft aria-hidden size={20} strokeWidth={2.2} />
                </button>
              )}
              <a
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                className={cn("scard-round scard-open", !many && "scard-open-wide")}
                aria-label={`Read this report at ${source.publisher}`}
              >
                <ArrowUpRight aria-hidden size={22} strokeWidth={2.2} />
                {!many && <span>Read at {source.publisher}</span>}
              </a>
              {many && (
                <button
                  type="button"
                  className="scard-round"
                  onClick={() => step(1)}
                  aria-label="Next report"
                >
                  <ChevronRight aria-hidden size={20} strokeWidth={2.2} />
                </button>
              )}
            </div>
            <span className="sr-only" aria-live="polite">
              {many ? `Report ${at + 1} of ${sources.length}: ${source.publisher}` : ""}
            </span>
            <span className="sr-only" role="status" data-slot="copied">
              {copied ? "Link copied" : ""}
            </span>
          </div>
        </div>
      </CornerActions>

      {/* Under the picture, in the page's ink: where the incident stands, whichever report
          is showing, then that report's synopsis. */}
      <div className="mt-3 flex flex-col gap-2">
        <Trust trust={item.trust} layout="post" />
        {(item.investigating || watched || item.inFeed === false) && (
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] leading-[18px] text-ink-2" data-slot="notes">
            {item.investigating && <span>Under investigation</span>}
            {watched && <span>On your watch list</span>}
            {/* search finds every event; this one is kept out of the log's lists */}
            {item.inFeed === false && <span>Not shown in the incident log</span>}
          </p>
        )}
        {!onPage && synopsis && (
          <p className="line-clamp-3 max-w-[68ch] text-[15px] leading-[22px] text-ink-2" data-slot="what-happened">
            {synopsis.ai && <AiLabel />}
            {synopsis.text}
          </p>
        )}
        {!onPage && at === 0 && item.actionLine && <ActionLine item={item} />}
        {!onPage && (Boolean(item.attackVector) || Boolean(item.threatActors?.length)) && (
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-0.5 text-[13px] leading-[18px]">
            {item.attackVector && (
              <>
                <dt className="text-ink-3">How</dt>
                <dd className="text-ink">{item.attackVector}</dd>
              </>
            )}
            {item.threatActors && item.threatActors.length > 0 && (
              // A source's attribution, as text. Never a place on the globe.
              <>
                <dt className="text-ink-3">Named by a source</dt>
                <dd className="text-ink">{item.threatActors.join(", ")}</dd>
              </>
            )}
          </dl>
        )}
        {open && (
          <div className="rounded-[12px] bg-surface px-4 pt-1 pb-3" data-slot="details">
            {details}
            {page && (
              <Link
                href={page}
                className="mt-2 inline-flex items-center gap-1 text-[13px] font-medium text-ink underline underline-offset-4"
              >
                Open the event page
                <ArrowUpRight aria-hidden className="size-3.5" />
              </Link>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

function fallbackSource(item: FeedItem): FeedSource {
  return {
    publisher: item.publisher,
    url: item.url,
    headline: item.headline,
    publishedAt: item.publishedAt,
    excerpt: item.excerpt,
    image: item.image ?? null,
    claim: false,
  };
}

/* share: a real control here (the block's was only a mark) */
function ShareRound({ title, url }: { title: string; url: string }) {
  const [outcome, setOutcome] = useState<Outcome>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const press = async () => {
    const result = await shareOrCopy({ title, url: new URL(url, window.location.href).href });
    if (result === "shared" || result === null) return;
    setOutcome(result);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOutcome(null), 1800);
  };
  const said = outcome === "copied" ? "Link copied" : outcome === "failed" ? "Could not copy the link" : "";
  return (
    <span className="relative inline-flex">
      <button type="button" className="scard-round" onClick={press} aria-label="Share" title="Share">
        <Share aria-hidden size={17} strokeWidth={2.2} />
      </button>
      <GlideTip text={said || "Link copied"} open={outcome !== null} />
      <span role="status" className="sr-only">
        {said}
      </span>
    </span>
  );
}
