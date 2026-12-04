"use client";

// A post's picture (#23), the same in every size of post: the earliest report's own photo, loaded
// by the reader's browser from the publisher with no referrer and fading in over a reserved box;
// with no photo, or one that fails, a designed tile: the organisation's logo shown whole on the
// light surface, else its name (or the kind of event) over a motif for that kind (#23, the owner,
// 2026-12-02: never a blank box), so a photo and a mark never look like the same kind of thing. An attacker
// claim never shows a photo (a tracker's images are leak-site screenshots).
import { useEffect, useRef, useState } from "react";

import { LogoMark } from "@/components/feed/logo-mark";
import { MediaMorph } from "@/components/feed/story-parts";
import { TypeMark } from "@/components/posts/type-motif";
import type { FeedItem } from "@/lib/feed";
import { organisationInvolved, photoOf, plainKind } from "@/lib/post";
import { cn } from "@/lib/utils";

/** A picture-less post's solid ground: the verdict's hue at its deep end, ink with no verdict. */
const GROUND: Record<string, string> = {
  act_now: "var(--c-tile-act, #a14a07)",
  worth_checking: "var(--c-tile-check, #5b33a8)",
  no_action: "var(--c-tile-clear, #1b6b3e)",
  none: "var(--c-tile-none, #262b35)",
};

export function PostPicture({
  item,
  className,
  morph = false,
  eager = false,
  size = "large",
  caption = false,
  whole = false,
  ground = "verdict",
}: {
  item: FeedItem;
  /** The box: its aspect ratio and corners come from here. */
  className?: string;
  /** Carries the view-transition name to the incident's page (one per event on a page). */
  morph?: boolean;
  eager?: boolean;
  /** How large the mark is drawn when there is no photo. */
  size?: "large" | "small";
  /** Credit the photo under it ("Image: publisher"), only while a photo shows. */
  caption?: boolean;
  /** Show a photo whole unless it nearly fits the frame already (the incident page's anchor: a
   * publisher's wide graphic, often a logo, is never cut mid-word there). */
  whole?: boolean;
  /** "verdict": the solid ground in the verdict's hue (the incident page and older lists).
   * "neutral": Home's quiet surface from the page's own tokens, the logo or name in ink, and the
   * verdict only as a thin edge along the top (the owner, 2026-12-03, on Home's orange block:
   * "do you seriously think this looks good"). */
  ground?: "verdict" | "neutral";
}) {
  const photo = photoOf(item);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  // A publisher's picture too small for its frame (a logo graphic, a small banner) is shown whole
  // on the neutral ground rather than blown up and cropped (the coordinator, 2026-12-02: SAP's
  // 500x200 logo read as "AP" in the featured frame). An ordinary photo still covers: the finish
  // review found a looser shape test shrank 16:9 photos in 4:3 thumbnails.
  const [fit, setFit] = useState<"cover" | "contain">("cover");
  const img = useRef<HTMLImageElement>(null);
  const judge = (el: HTMLImageElement) => {
    const box = el.parentElement!;
    const frame = box.clientWidth / Math.max(1, box.clientHeight);
    const own = el.naturalWidth / Math.max(1, el.naturalHeight);
    // Too small (under 60% of the frame's width), or a shape far from the frame's (over 1.5
    // times wider or taller, as a 500x200 logo is; a 16:9 or 1.91:1 photo is at most 1.43 off
    // any of our frames, so photos still cover).
    const small = el.naturalWidth < box.clientWidth * 0.6;
    const farShape = Math.abs(Math.log(own / frame)) > Math.log(whole ? 1.1 : 1.5);
    setFit(small || farShape ? "contain" : "cover");
  };
  // An image that settled before React attached its handlers never fires load or error again.
  useEffect(() => {
    const el = img.current;
    if (!el || !el.complete || !el.currentSrc) return;
    if (el.naturalWidth === 0) setFailed(true);
    else {
      judge(el);
      setLoaded(true);
    }
    // Once, for an image that settled before hydration; `judge` reads only the element and props.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const showPhoto = photo && !failed;
  // The tile names (and shows the logo of) the organisation only when the roles say it was hit
  // or is the product involved; otherwise the kind of event.
  const involved = organisationInvolved(item);
  const logo = involved ? item.logo : null;
  // No logo (or one that fails): the organisation's name; with no organisation, the kind of
  // incident in plain words (round 4 audit: "Exploitation in the wild" on a tile).
  const kind = plainKind(item.eventType ?? item.categoryName ?? null);
  const name = (
    <span
      className={cn(
        "relative line-clamp-3 text-center font-bold tracking-[-0.01em] text-balance text-white",
        size === "large" ? "text-[1.375rem] leading-[1.75rem]" : "text-[0.8125rem] leading-[1rem]",
      )}
    >
      {(involved ? item.organization : null) ?? kind ?? "Security incident"}
    </span>
  );
  const inner = (
    <div className={cn("post-pic relative overflow-hidden bg-pic", className)} data-media={showPhoto ? "photo" : "tile"}>
      {/* the tile is always underneath, so a photo still on its way (or one that never comes)
          leaves it showing, never an empty box. A solid ground in the verdict's hue (ink with no
          verdict), never a pale wash (round 4 audit, the owner: solid, deliberate colour), with
          the maker's mark large in its light version, or the kind of incident's mark and name. */}
      {ground === "neutral" ? (
        <span
          className="post-pic-tile absolute inset-0 grid place-items-center bg-pic p-[10%]"
          data-slot="tile"
          data-ground="neutral"
          data-tile={logo ? "logo" : "motif"}
          data-level={item.verdict?.level}
          aria-hidden={showPhoto ? true : undefined}
          style={showPhoto && loaded ? { visibility: "hidden" } : undefined}
        >
          {/* the verdict as a thin edge, never a fill */}
          {item.verdict && <span aria-hidden className="verdict absolute inset-x-0 top-0 h-[3px] bg-(--verdict)" data-level={item.verdict.level} />}
          {logo ? (
            <span className="flex max-h-full max-w-full flex-col items-center justify-center gap-[6cqh]">
              {/* the logo for a light surface, and for a dark one in the dark theme */}
              <span className="contents dark:hidden">
                <LogoMark
                  logo={logo}
                  use="surface"
                  label={!showPhoto}
                  className={cn("w-auto fill-ink", size === "large" ? "h-[28cqh] max-h-24 max-w-[48cqw]" : "h-[38cqh] max-w-[60cqw]")}
                  imageClassName={cn("post-pic-logo max-w-full object-contain", size === "large" ? "max-h-[28cqh]" : "max-h-[38cqh]")}
                  fallback={name}
                />
              </span>
              <span className="hidden dark:contents">
                <LogoMark
                  logo={logo}
                  use="tile"
                  label={!showPhoto}
                  className={cn("w-auto fill-ink", size === "large" ? "h-[28cqh] max-h-24 max-w-[48cqw]" : "h-[38cqh] max-w-[60cqw]")}
                  imageClassName={cn("post-pic-logo max-w-full object-contain", size === "large" ? "max-h-[28cqh]" : "max-h-[38cqh]")}
                  fallback={name}
                />
              </span>
              {item.organization && (
                <span aria-hidden className="post-pic-name text-center text-[0.8125rem] leading-[1.125rem] font-medium text-ink-3">
                  {item.organization}
                </span>
              )}
            </span>
          ) : (
            <span className="flex max-w-full flex-col items-center justify-center gap-[5cqh]">
              <TypeMark eventType={item.eventTypeKey} size={size === "large" ? "large" : "small"} className="text-ink-3" />
              <span className={cn("relative line-clamp-3 text-center font-bold tracking-[-0.015em] text-balance text-ink", size === "large" ? "text-[1.5rem] leading-[1.875rem]" : "text-[0.8125rem] leading-[1rem]")}>
                {(involved ? item.organization : null) ?? kind ?? "Security incident"}
              </span>
            </span>
          )}
        </span>
      ) : (
      <span
        className="post-pic-tile tile-ground absolute inset-0 grid place-items-center p-[8%]"
        data-slot="tile"
        data-tile={logo ? "logo" : "motif"}
        data-level={item.verdict?.level}
        aria-hidden={showPhoto ? true : undefined}
        // the ground set here too, with its value as the fallback, so the tile is never the pale
        // panel even where the stylesheet's tokens are missing (a stale dev server, 2026-12-03)
        // under a picture that has arrived the tile is gone, so a transparent logo picture never
        // shows the tile's words through it (the baseline audit's US Air Force card)
        style={{ background: GROUND[item.verdict?.level ?? ""] ?? GROUND.none, color: "#fff", ...(showPhoto && loaded ? { visibility: "hidden" } : {}) }}
      >
        {logo ? (
          <span className="flex max-h-full max-w-full flex-col items-center justify-center gap-[5cqh]">
            <LogoMark
              logo={logo}
              use="tile"
              label={!showPhoto}
              className={cn("w-auto fill-white", size === "large" ? "h-[30cqh] max-h-24 max-w-[50cqw]" : "h-[40cqh] max-w-[64cqw]")}
              imageClassName="post-pic-logo max-h-full max-w-full object-contain"
              fallback={name}
            />
            {item.organization && (
              <span aria-hidden className="post-pic-name text-center text-[0.8125rem] leading-[1.125rem] font-medium text-white/85">
                {item.organization}
              </span>
            )}
          </span>
        ) : (
          <span className="flex max-w-full flex-col items-center justify-center gap-[5cqh]">
            <TypeMark eventType={item.eventTypeKey} size={size === "large" ? "large" : "small"} />
            {name}
          </span>
        )}
      </span>
      )}
      {showPhoto && (
        // eslint-disable-next-line @next/next/no-img-element -- the publisher's picture, as sent
        <img
          ref={img}
          src={photo.url}
          alt={`Picture from ${photo.publisher}`}
          referrerPolicy="no-referrer"
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          data-loaded={loaded || undefined}
          data-fit={fit}
          onLoad={(e) => {
            judge(e.currentTarget);
            setLoaded(true);
          }}
          onError={() => setFailed(true)}
          className="post-pic-img absolute inset-0 size-full object-cover"
        />
      )}
    </div>
  );
  const framed = morph ? <MediaMorph id={item.id}>{inner}</MediaMorph> : inner;
  if (!caption) return framed;
  return (
    <figure>
      {framed}
      {/* credited once the picture shows, never for one still on its way or one that failed */}
      {showPhoto && loaded && <figcaption className="mt-2 text-[0.8125rem] leading-[1.125rem] text-ink-3">Image: {photo.publisher}</figcaption>}
    </figure>
  );
}
