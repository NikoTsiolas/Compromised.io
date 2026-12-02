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
  const img = useRef<HTMLImageElement>(null);
  // An image that settled before React attached its handlers never fires load or error again.
  useEffect(() => {
    const el = img.current;
    if (!el || !el.complete || !el.currentSrc) return;
    if (el.naturalWidth === 0) setFailed(true);
    else setLoaded(true);
  }, []);
  const showPhoto = photo && !failed;
  const inner = (
    <div className={cn("post-pic relative overflow-hidden bg-surface", className)} data-media={showPhoto ? "photo" : "tile"}>
      {showPhoto ? (
        // eslint-disable-next-line @next/next/no-img-element -- the publisher's picture, as sent
        <img
          ref={img}
          src={photo.url}
          alt={`Picture from ${photo.publisher}`}
          referrerPolicy="no-referrer"
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          data-loaded={loaded || undefined}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className="post-pic-img absolute inset-0 size-full object-cover"
        />
      ) : (
        <span className="absolute inset-0 grid place-items-center" data-slot="tile">
          {item.logo ? (
            <LogoMark logo={item.logo} className={cn("w-auto fill-ink", size === "large" ? "h-[22%] max-h-14 max-w-[40%]" : "h-[34%] max-w-[60%]")} />
          ) : (
            <span aria-hidden className={cn("font-bold text-ink-3", size === "large" ? "text-[44px]" : "text-[20px]")}>
              {(item.organization ?? item.categoryName ?? "?").slice(0, 1).toUpperCase()}
            </span>
          )}
        </span>
      )}
    </div>
  );
  const framed = morph ? <MediaMorph id={item.id}>{inner}</MediaMorph> : inner;
  if (!caption) return framed;
  return (
    <figure>
      {framed}
      {showPhoto && <figcaption className="mt-2 text-[13px] leading-[18px] text-ink-3">Image: {photo.publisher}</figcaption>}
    </figure>
  );
}
