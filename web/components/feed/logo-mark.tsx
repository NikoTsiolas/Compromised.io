"use client";

// A company's logo wherever it appears (#19, #20): the round mark, the picture tile and the post
// card all draw it through here. It tries, in order, Brandfetch's images (on the tile, the full
// logo and then the square icon), the Simple Icons path, then the caller's `fallback` (a
// lettermark), stepping down when an image fails to load: the box
// it sits in is sized by the caller, so a step down never moves anything around it.
//
// Brandfetch's images are hotlinked by the reader's browser, never through our server. Their CDN
// needs our origin as the Referer while the site sends `Referrer-Policy: no-referrer`, so these
// images alone carry `referrerpolicy="origin"`: the site's origin, never the page's path.
// Publisher photos keep no referrer.
import { useEffect, useRef, useState, type ReactNode } from "react";

import type { Logo } from "@/lib/feed";
import { cn } from "@/lib/utils";

export function LogoMark({
  logo,
  use = "mark",
  className,
  imageClassName,
  fallback = null,
  label = true,
}: {
  logo: Logo;
  /** "mark": the round mark (the brand's square icon, filling the disc). "tile": the picture
   *  tile's dark ground (the brand's full logo in its light version). */
  use?: "mark" | "tile" | "surface";
  /** For the Simple Icons drawing. */
  className?: string;
  /** For Brandfetch's image. */
  imageClassName?: string;
  /** Drawn when neither image nor icon can be: the caller's lettermark. */
  fallback?: ReactNode;
  /** Named for screen readers ("1Password logo"), or decorative beside a written name. */
  label?: boolean;
}) {
  const sources = (
    logo.brand
      ? use === "tile"
        ? [logo.brand.onDark, logo.brand.tileIcon]
        : use === "surface"
          ? [logo.brand.onLight, logo.brand.tileIcon]
          : [logo.brand.mark]
      : []
  ).filter((s): s is string => Boolean(s));
  // How many of the sources have failed to load; the next one is tried.
  const [failed, setFailed] = useState(0);
  const src = sources[failed];
  const [ratio, setRatio] = useState<number | null>(null);
  // Steps past `failedSrc` once, however many ways its failure is reported.
  const fail = (failedSrc: string) => {
    setRatio(null);
    setFailed((n) => (sources[n] === failedSrc ? n + 1 : n));
  };
  const img = useRef<HTMLImageElement>(null);

  const settle = (el: HTMLImageElement) => {
    if (el.naturalWidth === 0) fail(el.getAttribute("src") ?? "");
    else setRatio(el.naturalWidth / el.naturalHeight);
  };
  // An image that settled before React attached its handlers never fires onLoad or onError.
  useEffect(() => {
    const el = img.current;
    if (el?.complete) settle(el);
    // Once per image: `settle` only sets state from the element it is given.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  const name = `${logo.title} logo`;
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- hotlinked as Brandfetch requires
      <img
        ref={img}
        key={src}
        src={src}
        alt={label ? name : ""}
        referrerPolicy="origin"
        loading="lazy"
        decoding="async"
        data-logo="brandfetch"
        data-shape={use !== "mark" && src === logo.brand?.tileIcon ? "icon" : undefined}
        data-loaded={ratio !== null || undefined}
        // Its shape, for the tile's equal-area sizing (a wide wordmark and a square symbol read
        // at the same weight).
        style={ratio ? ({ "--logo-ar": ratio.toFixed(3) } as React.CSSProperties) : undefined}
        onLoad={(e) => settle(e.currentTarget)}
        onError={() => fail(src)}
        className={cn(use === "mark" && "size-full object-cover", imageClassName)}
      />
    );
  }
  if (logo.path) {
    const named = label ? { role: "img", "aria-label": name } : { "aria-hidden": true };
    return (
      <svg viewBox="0 0 24 24" data-logo="simple-icons" className={className} {...named}>
        <path d={logo.path} />
      </svg>
    );
  }
  return <>{fallback}</>;
}
