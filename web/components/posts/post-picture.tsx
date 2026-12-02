"use client";

// A post's picture (#23), the same in every size of post: the earliest report's own photo, loaded
// by the reader's browser from the publisher with no referrer and fading in over a reserved box;
// with no photo, or one that fails, the organisation's mark (its logo, else its first letter) on
// the light surface, so a photo and a mark never look like the same kind of thing. An attacker
// claim never shows a photo (a tracker's images are leak-site screenshots).
import { useEffect, useRef, useState } from "react";

import { LogoMark } from "@/components/feed/logo-mark";
import { MediaMorph } from "@/components/feed/story-parts";
import type { FeedItem } from "@/lib/feed";
import { photoOf } from "@/lib/post";
import { cn } from "@/lib/utils";

export function PostPicture({
  item,
  className,
  morph = false,
  eager = false,
  size = "large",
  caption = false,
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
}) {
  const photo = photoOf(item);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  // A publisher's picture that is too small for the frame, or far from its shape (a wide logo
  // graphic, a banner), is shown whole on the neutral ground rather than cropped and blown up
  // (the coordinator, 2026-12-02: SAP's 500x200 logo read as "AP" in the featured frame).
  const [fit, setFit] = useState<"cover" | "contain">("cover");
  const img = useRef<HTMLImageElement>(null);
  const judge = (el: HTMLImageElement) => {
    const box = el.parentElement!;
    const frame = box.clientWidth / Math.max(1, box.clientHeight);
    const own = el.naturalWidth / Math.max(1, el.naturalHeight);
    const small = el.naturalWidth < box.clientWidth * 0.6;
    setFit(small || Math.abs(Math.log(own / frame)) > Math.log(1.3) ? "contain" : "cover");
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
  }, []);
  const showPhoto = photo && !failed;
  const inner = (
    <div className={cn("post-pic relative overflow-hidden bg-surface", className)} data-media={showPhoto ? "photo" : "tile"}>
      {/* the organisation's mark is always underneath, so a photo still on its way (or one
          that never comes) leaves the mark showing, never an empty box */}
      <span className="absolute inset-0 grid place-items-center p-[8%]" data-slot="tile" aria-hidden={showPhoto ? true : undefined}>
        {item.logo ? (
          <LogoMark
            logo={item.logo}
            label={!showPhoto}
            className={cn("w-auto fill-ink", size === "large" ? "h-[22%] max-h-14 max-w-[40%]" : "h-[34%] max-w-[60%]")}
          />
        ) : (
          // no logo: the organisation's name, set in ink (a single letter read as a placeholder)
          <span
            className={cn(
              "line-clamp-2 text-center font-bold tracking-[-0.01em] text-balance text-ink",
              size === "large" ? "text-[28px] leading-[34px]" : "text-[13px] leading-[16px]",
            )}
          >
            {item.organization ?? item.categoryName ?? "Security incident"}
          </span>
        )}
      </span>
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
          className="post-pic-img absolute inset-0 size-full bg-surface object-cover"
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
      {showPhoto && loaded && <figcaption className="mt-2 text-[13px] leading-[18px] text-ink-3">Image: {photo.publisher}</figcaption>}
    </figure>
  );
}
