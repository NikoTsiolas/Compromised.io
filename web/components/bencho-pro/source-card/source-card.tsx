"use client";

// One incident as a post (#19), restructured 2026-12-01 after the outside review the owner passed
// on and Impeccable's critique of the first page. It began as Bencho Pro's "Cover player" block (a
// card that is all picture, frosted controls on it); what is kept of it is the picture as the
// post's large image, rounded, stepping through the reports' own pictures by pointer, keyboard
// and touch, with nothing advancing on its own.
//
// Reading order, nothing said twice (the review):
//  1. the headline: the specific event, its title (the API's `headline` once #22 sends one);
//  2. one line of metadata: the organisation, what kind of incident, when it was first reported,
//     and in words any standing ("Under investigation", "On your watch list");
//  3. one sentence: what happened;
//  4. the evidence: who says so, in the API's trust wording, and each outlet as a link to its
//     report ("Read at"), so the reader can check it; the score is on the incident's page;
//  5. what to do, only when a source says;
//  6. the picture, after the words, so it never pushes the headline and the evidence down (as a
//     post on Bluesky puts its media after its text); a publisher's photo at 3:2, or the
//     organisation's mark on a short light band, so a photo and a logo never look like the same
//     kind of thing. An attacker claim or a vendor's release, with nothing to show, is a text
//     post with no picture;
//  7. Watch, Share and Details, quiet words at the foot. On a desktop pointer, "Show only" and
//     "Copy link" also fold out of the post's corner on hover (the owner's Action node,
//     components/feed/corner-actions.tsx); elsewhere they sit behind "More".
// Dropped: every word and control on the picture, the frosted glass and the dark shade (the
// critique's "music-player chrome"), and the publisher's headline as the picture's title.
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";

import { GlideTip } from "@/components/bencho-pro/glide-tip";
import { ArrivalFade } from "@/components/bencho-pro/text-fade/arrival-fade";
import { CompanyAvatar } from "@/components/feed/company-avatar";
import { CornerActions, type CornerAction } from "@/components/feed/corner-actions";
import { lettermark } from "@/components/feed/event-tile";
import { LocalTime } from "@/components/feed/local-time";
import { LogoMark } from "@/components/feed/logo-mark";
import { copyWithSelection, shareOrCopy, type Outcome } from "@/components/feed/post-actions";
import { ActionLine, AiLabel, categoryName, MediaMorph, summaryText } from "@/components/feed/story-parts";
import { useCompanySift } from "@/components/log/company-sift";
import { eventPath, hasEventPage } from "@/lib/event";
import type { FeedItem, FeedSource } from "@/lib/feed";
import { cn } from "@/lib/utils";
import { isWatched, toggleWatch, useWatchlist } from "@/lib/watchlist";

import "./source-card.css";

/** What the post is called: the event itself (#22 will send a `headline`; until then its title). */
export const headlineOf = (item: FeedItem) => item.headline;

export function SourceCard({
  item,
  now,
  details,
  headingLevel = 3,
  page: onPage = false,
}: {
  /** The event's own page: the headline is its h1 and not a link; the evidence carries the score
   * (labelled "Evidence confidence", its reasons a click away); the page lays out the rest. */
  page?: boolean;
  item: FeedItem;
  now?: Date;
  /** The technical details (CVEs, how, who a source names), opened from "Details". */
  details: ReactNode;
  headingLevel?: 1 | 2 | 3;
}) {
  const sources = item.sources.length > 0 ? item.sources : [fallbackSource(item)];
  const claimed = item.trust?.status === "claimed";
  // The pictures the reports sent; an attacker claim never shows one (a tracker's images are
  // leak-site screenshots), whatever a source sent.
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const photos = claimed
    ? []
    : sources.filter((s) => s.image && !s.claim && !failed[s.image.url]).map((s) => s.image!);
  // Nothing to show: an attacker claim, or a vendor's release (#21), is a text post.
  const compact = claimed || Boolean(item.release);
  const [at, setAt] = useState(0);
  const photo = photos.length ? photos[Math.min(at, photos.length - 1)] : null;
  const hadPhoto = !claimed && sources.some((s) => s.image && !s.claim);
  const many = photos.length > 1;
  const step = (d: 1 | -1) => setAt((i) => (i + d + photos.length) % photos.length);

  const [loaded, setLoaded] = useState<Record<string, boolean>>({});
  // An image that settled before React attached its handlers never fires load or error again.
  // (A lazy image the browser has not started on is also "complete", with no source chosen yet:
  // that is not a failure.)
  const img = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const el = img.current;
    if (!el || !el.complete || !el.currentSrc) return;
    const url = el.dataset.url!;
    if (el.naturalWidth === 0) setFailed((f) => ({ ...f, [url]: true }));
    else setLoaded((l) => ({ ...l, [url]: true }));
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
  const headline = headlineOf(item);
  const page = hasEventPage(item.id) ? eventPath(item.id) : undefined;
  const headingId = `incident-${item.id}-name`;
  const H = onPage ? "h1" : headingLevel === 1 ? "h1" : headingLevel === 2 ? "h2" : "h3";
  const category = categoryName(item);
  // One sentence: a release says what it holds; otherwise the summary, or the first report's
  // own excerpt.
  const sentence = item.release ? { text: item.release.summary, ai: false } : summaryText(item);
  // The tile's lettermark: when there is no logo, and when the logo fails to load (#20).
  const letter = (
    <span className="scard-tile-letter" aria-hidden>
      {lettermark(item.organization ?? category ?? "Security incident")}
    </span>
  );

  /* touch: a sideways swipe on the picture steps; an up or down one scrolls the page */
  const swipe = useRef<{ x: number; y: number } | null>(null);

  // "Show only" and "Copy link": out of the corner on a desktop pointer, behind "More" elsewhere.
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
                href: `/everything?company=${encodeURIComponent(item.organization)}`,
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

  const body = (
    <div className="flex flex-col">
      <H id={headingId} className={cn("scard-headline", onPage && "scard-headline-page")}>
        {page && !onPage ? (
          <Link href={page}>
            {/* a newly arrived post's headline fades in word by word (the owner's choice) */}
            <ArrivalFade id={item.id} text={headline} />
          </Link>
        ) : (
          headline
        )}
      </H>
      <p className="scard-meta" data-slot="meta">
        {item.organization && (
          <span className="inline-flex items-center gap-1.5">
            <CompanyAvatar organization={item.organization} logo={item.logo} size="sm" />
            <span className="font-medium text-ink">{item.organization}</span>
          </span>
        )}
        {category && <span>{category}</span>}
        <span>
          First reported{" "}
          <LocalTime iso={item.publishedAt} style="short" now={now} className="font-mono text-[0.75rem] whitespace-nowrap" />
        </span>
        {item.investigating && <span data-slot="note">Under investigation</span>}
        {watched && <span data-slot="note">On your watch list</span>}
        {/* search finds every event; this one is kept out of the log's lists */}
        {item.inFeed === false && <span data-slot="note">Not shown in the incident log</span>}
      </p>
      {!onPage && sentence && (
        <p className="scard-sentence" data-slot="what-happened">
          {sentence.ai && <AiLabel />}
          {sentence.text}
        </p>
      )}
      <Evidence item={item} sources={sources} page={onPage} />
      {!onPage && item.actionLine && <ActionLine item={item} />}
    </div>
  );

  return (
    <article
      aria-labelledby={headingId}
      data-slot="incident-card"
      data-organization={item.organization ?? undefined}
      data-release={item.release ? item.release.kind : undefined}
      data-compact={compact || undefined}
      className="flex w-full min-w-0 flex-col"
    >
      {onPage ? body : <CornerActions actions={actions} label={`More for ${headline}`}>{body}</CornerActions>}

      {!compact && (
        <figure
          className="mt-4"
          onKeyDown={(e) => {
            if (!many) return;
            if (e.key === "ArrowRight") {
              e.preventDefault();
              step(1);
            } else if (e.key === "ArrowLeft") {
              e.preventDefault();
              step(-1);
            }
          }}
        >
          <div
            className="scard"
            data-media={photo ? "photo" : "tile"}
            // a report sent a picture that did not load: its mark keeps the picture's box, so
            // nothing around it moves
            data-reserved={!photo && hadPhoto ? "" : undefined}
            data-many={many || undefined}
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
            <MediaMorph id={item.id}>
              {photo ? (
                // A plain <img>: loaded by the reader's browser from the publisher, no referrer.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  ref={img}
                  key={photo.url}
                  data-url={photo.url}
                  data-loaded={loaded[photo.url] || undefined}
                  className="scard-img"
                  src={photo.url}
                  alt={`Picture from ${photo.publisher}`}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  decoding="async"
                  onError={() => setFailed((f) => ({ ...f, [photo.url]: true }))}
                  onLoad={() => setLoaded((l) => ({ ...l, [photo.url]: true }))}
                />
              ) : (
                <span className="scard-tile" data-slot="tile">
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
            </MediaMorph>
          </div>
          {/* the caption keeps its row when a picture fails, so nothing below it moves */}
          {(photo || hadPhoto) && (
            <figcaption className="scard-caption">
              <span className="min-w-0 truncate">{photo ? `Image: ${photo.publisher}` : ""}</span>
              {many && (
                <span className="flex flex-none items-center gap-1">
                  <button type="button" className="scard-step" onClick={() => step(-1)} aria-label="Previous picture">
                    <ChevronLeft aria-hidden size={18} strokeWidth={2} />
                  </button>
                  <span className="font-mono text-[0.75rem] tabular">
                    {Math.min(at, photos.length - 1) + 1} of {photos.length}
                  </span>
                  <button type="button" className="scard-step" onClick={() => step(1)} aria-label="Next picture">
                    <ChevronRight aria-hidden size={18} strokeWidth={2} />
                  </button>
                  <span className="sr-only" aria-live="polite">
                    Picture {Math.min(at, photos.length - 1) + 1} of {photos.length}, from {photo?.publisher}
                  </span>
                </span>
              )}
            </figcaption>
          )}
        </figure>
      )}

      {/* the post's own actions, last and quiet */}
      <div className="scard-actions">
        {item.organization && (
          <button
            type="button"
            aria-pressed={watched}
            aria-label={`Watch ${item.organization}`}
            onClick={() => toggleWatch(item.organization!)}
          >
            {watched ? `Watching ${item.organization}` : `Watch ${item.organization}`}
          </button>
        )}
        <ShareButton title={headline} url={page ?? item.url} />
        {!onPage && (
          <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            Details
          </button>
        )}
        {!onPage && (
          <span className="relative scard-more-wrap">
            <button
              type="button"
              className="scard-more"
              aria-expanded={menu}
              aria-controls={menuId}
              aria-label={`More for ${headline}`}
              onClick={() => setMenu((m) => !m)}
            >
              More
            </button>
            {menu && (
              <ul id={menuId} ref={menuRef} className="scard-menu" aria-label={`More for ${headline}`}>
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
          </span>
        )}
        <span className="sr-only" role="status" data-slot="copied">
          {copied ? "Link copied" : ""}
        </span>
      </div>

      {open && (
        <div className="mt-3 border-t border-rule pt-3" data-slot="details">
          {(item.attackVector || Boolean(item.threatActors?.length)) && (
            <dl className="mb-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5 text-[0.8125rem] leading-[1.125rem]">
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
          {details}
          {page && (
            <Link
              href={page}
              className="mt-2 inline-flex items-center gap-1 text-[0.8125rem] font-medium text-ink underline underline-offset-4"
            >
              Open the incident&rsquo;s page, with its evidence confidence
              <ArrowUpRight aria-hidden className="size-3.5" />
            </Link>
          )}
        </div>
      )}
    </article>
  );
}

/**
 * Who says so, before any number: the API's trust wording, then every outlet as a link to its own
 * report. On the incident's page the score follows, named "Evidence confidence", with how it is
 * worked out a click away; on a post it is left to that page.
 */
function Evidence({ item, sources, page }: { item: FeedItem; sources: FeedSource[]; page: boolean }) {
  const trust = item.trust;
  // One link per outlet (its earliest report), in the order they reported.
  const outlets = sources.filter((s, i) => sources.findIndex((x) => x.publisher === s.publisher) === i);
  return (
    <div className="scard-evidence" aria-label="Evidence" role="group" data-slot="evidence">
      {trust && (
        <span
          data-slot="trust"
          data-status={trust.status}
          className={cn(
            "font-medium",
            trust.status === "claimed" ? "text-red-ink" : "text-ink",
            trust.status === "disputed" && "line-through decoration-1",
          )}
        >
          {trust.label}.
        </span>
      )}{" "}
      <span className="text-ink-2">
        Read at{" "}
        {outlets.map((s, i) => (
          <Fragment key={s.url}>
            {i > 0 && (i === outlets.length - 1 ? " and " : ", ")}
            <a href={s.url} target="_blank" rel="noopener noreferrer" title={s.headline}>
              {s.claim ? `${s.publisher} (attacker claim)` : s.publisher}
            </a>
          </Fragment>
        ))}
        .
      </span>
      {page && trust && (
        <span className="mt-1 block text-ink-2">
          {/* said whole to a screen reader as the score's name, never as hidden text (which is
              still selected and copied beside the visible score) */}
          Evidence confidence{" "}
          <span
            role="img"
            aria-label={`Trust: ${trust.label} · ${trust.score}/100 · Sources: ${trust.sources.join(", ")}`}
          >
            <span className="font-mono font-bold text-ink tabular">{trust.score}</span>
            <span className="font-mono text-[0.75rem]">/100</span>
          </span>
          {" · "}
          <Link href="/how-we-score" className="underline decoration-rule underline-offset-4 hover:decoration-ink">
            How we score
          </Link>
        </span>
      )}
    </div>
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

/* share: the browser's share sheet where there is one, else the link copied and said so */
function ShareButton({ title, url }: { title: string; url: string }) {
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
      <button type="button" onClick={press}>
        Share
      </button>
      <GlideTip text={said || "Link copied"} open={outcome !== null} />
      <span role="status" className="sr-only">
        {said}
      </span>
    </span>
  );
}
