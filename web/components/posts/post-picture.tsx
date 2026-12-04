"use client";

// A post's picture (#23), the same in every size of post: the earliest report's own photo, loaded
// by the reader's browser from the publisher with no referrer and fading in over a reserved box;
// with no photo, or one that fails, a designed tile: the organisation's logo shown whole on the
// light surface, else its name (or the kind of event) over a motif for that kind (#23, the owner,
// 2026-12-02: never a blank box), so a photo and a mark never look like the same kind of thing. An attacker
// claim never shows a photo (a tracker's images are leak-site screenshots).
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { LogoMark } from "@/components/feed/logo-mark";
import { MediaMorph } from "@/components/feed/story-parts";
import type { FeedItem } from "@/lib/feed";
import { organisationInvolved, photoOf, plainKind } from "@/lib/post";
import { cn } from "@/lib/utils";


function onTheme(change: () => void) {
  const observer = new MutationObserver(change);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
}
const pageIsDark = () => document.documentElement.classList.contains("dark");

export function PostPicture({
  item,
  className,
  morph = false,
  eager = false,
  size = "large",
  caption = false,
  whole = false,
  cover = false,
  photoFirst = false,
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
  /** The frame takes the photo's own shape, held between 1.5:1 and 2.1:1, and the photo fills it
   * (the incident page's picture, Home's lead and Latest, 2026-12-04): a publisher's wordmark is
   * not sliced by a frame of another shape, and the photo is never letterboxed in a larger frame;
   * beyond that range, and for a small source, it is cropped from the centre. */
  whole?: boolean;
  /** Always fill the frame (Home's posters and featured picture, 2026-12-03: a 16:9 photo in a
   * 4:5 poster is cropped, never letterboxed); only a picture far too small is shown whole. */
  cover?: boolean;
  /** Home (2026-12-03): while a photo is on its way only the plain picture ground shows, and the
   * logo tile (with its logo request) is drawn only if there is no photo or it fails; so the
   * entrance never flashes a tile before the photo, and no unseen logo is fetched (the hidden
   * tiles' light logos were Home's four 404s). */
  photoFirst?: boolean;
}) {
  const photo = photoOf(item);
  // which logo file suits the ground: read from the page itself (the server assumes the site's
  // default, light), so the first render always matches the server's
  const dark = useSyncExternalStore(onTheme, pageIsDark, () => false);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  // A publisher's picture too small for its frame (a logo graphic, a small banner) is shown whole
  // on the neutral ground rather than blown up and cropped (the coordinator, 2026-12-02: SAP's
  // 500x200 logo read as "AP" in the featured frame). An ordinary photo still covers: the finish
  // review found a looser shape test shrank 16:9 photos in 4:3 thumbnails.
  const [fit, setFit] = useState<"cover" | "contain">("cover");
  const [ratio, setRatio] = useState<number | null>(null);
  const img = useRef<HTMLImageElement>(null);
  const judge = (el: HTMLImageElement) => {
    if (whole) {
      // fill the frame, never inside bands: the frame follows the photo's shape within limits
      const own = el.naturalWidth / Math.max(1, el.naturalHeight);
      const box = el.parentElement!;
      const frame = box.clientWidth / Math.max(1, box.clientHeight);
      // within 10% of the frame, a centre crop takes almost nothing: keep the frame, so nothing
      // below it moves; further off, the frame follows the photo
      if (Math.abs(Math.log(own / frame)) > Math.log(1.1)) setRatio(Math.min(2.1, Math.max(1.5, own)));
      setFit("cover");
      return;
    }
    const box = el.parentElement!;
    const frame = box.clientWidth / Math.max(1, box.clientHeight);
    const own = el.naturalWidth / Math.max(1, el.naturalHeight);
    // Too small (under 60% of the frame's width), or a shape far from the frame's (over 1.5
    // times wider or taller, as a 500x200 logo is; a 16:9 or 1.91:1 photo is at most 1.43 off
    // any of our frames, so photos still cover).
    const small = el.naturalWidth < box.clientWidth * (cover ? 0.35 : 0.6);
    const farShape = Math.abs(Math.log(own / frame)) > Math.log(1.5);
    setFit(small || (farShape && !cover) ? "contain" : "cover");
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
  // With no logo the name is the picture: set large and tight on the quiet ground, never a small
  // generic icon over a caption (the lead's review, 2026-12-03: such tiles "read as placeholders
  // that never loaded"). Sized by the tile's own width, so a long name still fits.
  const name = (
    <span
      className={cn(
        "relative line-clamp-3 text-center font-extrabold tracking-[-0.035em] text-balance break-words text-ink",
        size === "large" ? "text-[clamp(1.25rem,11cqw,3.25rem)] leading-[1.02]" : "text-[clamp(0.8125rem,13cqw,1.25rem)] leading-[1.05]",
      )}
      data-slot="tile-name"
    >
      {(involved ? item.organization : null) ?? kind ?? "Security incident"}
    </span>
  );
  const inner = (
    <div
      className={cn("post-pic relative overflow-hidden bg-pic", className)}
      data-media={showPhoto ? "photo" : "tile"}
      style={whole && showPhoto && ratio ? { aspectRatio: String(ratio) } : undefined}
    >
      {/* the tile is always underneath, so a photo still on its way (or one that never comes)
          leaves it showing, never an empty box: the quiet picture ground with the organisation's
          real logo in ink, or its name over the kind's mark, and the verdict only as a thin edge
          along the top, never a fill (the owner's colour scheme, 2026-12-03). Under a picture that
          has arrived the tile is hidden, so a transparent logo picture never shows its words
          through (the baseline audit's US Air Force card). */}
      {photoFirst && showPhoto ? (
        <span aria-hidden className="absolute inset-0 bg-pic" />
      ) : (
      <span
        className="post-pic-tile absolute inset-0 grid place-items-center bg-pic p-[10%]"
        data-slot="tile"
        data-ground="neutral"
        data-tile={logo ? "logo" : "motif"}
        data-level={item.verdict?.level}
        aria-hidden={showPhoto ? true : undefined}
        style={showPhoto && loaded ? { visibility: "hidden" } : undefined}
      >
        {item.verdict && <span aria-hidden className="verdict absolute inset-x-0 top-0 h-[3px] bg-(--verdict)" data-level={item.verdict.level} />}
        {logo ? (
          <span className="flex max-h-full max-w-full flex-col items-center justify-center gap-[6cqh]">
            {/* the logo's dark version on the light theme's ground, its light version on the dark */}
            <LogoMark
              logo={logo}
              use={dark ? "tile" : "surface"}
              label={!showPhoto}
              className={cn("w-auto fill-ink", size === "large" ? "h-[40cqh] max-h-36 max-w-[62cqw]" : "h-[46cqh] max-w-[70cqw]")}
              imageClassName={cn("post-pic-logo max-w-full object-contain", size === "large" ? "max-h-[40cqh]" : "max-h-[46cqh]")}
              fallback={name}
            />
            {item.organization && (
              <span aria-hidden className="post-pic-name text-center text-[0.8125rem] leading-[1.125rem] font-medium text-ink-3">
                {item.organization}
              </span>
            )}
          </span>
        ) : (
          <span className="flex max-w-full flex-col items-center justify-center gap-[5cqh]">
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
