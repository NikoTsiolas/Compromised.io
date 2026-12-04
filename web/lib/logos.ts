// Company logos, resolved on the server. In order of preference:
//
// 1. Brandfetch's Logo API (#20), when NEXT_PUBLIC_BRANDFETCH_CLIENT_ID is set and the catalog
//    knows the organisation's web address. Only the image addresses are built here; the reader's
//    browser hotlinks them from cdn.brandfetch.io, sending our origin as the Referer, and our
//    server never downloads, proxies or caches one (Brandfetch's terms). Each asks for a 404 for
//    an unknown brand, so our own fallbacks show rather than Brandfetch's placeholder.
// 2. Simple Icons (CC0; the marks remain their owners' trademarks). The whole icon set stays on
//    the server and only the one path an event needs is sent to the browser.
// 3. Nothing: the caller sets the name in type on its neutral ground. Never a letter tile.
//
// How colour wins over monochrome (logos coverage, 2026-12-04): wherever a logo sits on its own,
// the brand's square Brandfetch icon is asked for first; it is the full-colour app or social icon
// the brand publishes (Chrome's wheel, PayPal's P), the same in both themes because it carries its
// own ground. Simple Icons' single-colour glyph is drawn only when Brandfetch has nothing.
//
// An attacker claim nobody else has reported never wears the company's brand: it may not have
// been breached at all, so it gets no logo: its name, set in type.
import * as icons from "simple-icons";

import type { FeedItem, Logo } from "@/lib/feed";

type SimpleIcon = { slug: string; title: string; path: string };

const bySlug = new Map<string, SimpleIcon>(
  Object.values(icons as Record<string, SimpleIcon>)
    .filter((icon) => typeof icon?.slug === "string")
    .map((icon) => [icon.slug, icon]),
);

// Public by Brandfetch's design ("public and safe to use in frontend code"); it reaches the
// browser inside the image addresses. Read when a page is rendered rather than inlined at build
// time, so one build serves with or without it; unset, the site draws logos exactly as before.
const CLIENT_ID_VARIABLE = "NEXT_PUBLIC_BRANDFETCH_CLIENT_ID";

function brandfetchClientId(): string | null {
  return process.env[CLIENT_ID_VARIABLE]?.trim() || null;
}

/** Whether logos can come from Brandfetch where this runs (the client ID is set). */
export function brandfetchConfigured(): boolean {
  return brandfetchClientId() !== null;
}

// Brandfetch answers these with another brand's logo (checked 2026-12-01, #20; again 2026-12-04):
// Juniper's icon and logo are HPE's. Nothing is asked for them.
export const WRONG_AT_BRANDFETCH = new Set(["juniper.net"]);
// Right icon, wrong full logo: windows.com's icon is the Windows mark, but its wordmark reads
// "Windows 11". Where a full logo would be drawn, the icon is drawn instead.
const WRONG_FULL_LOGO = new Set(["windows.com"]);

const HOSTNAME = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

/** One Logo API address: https://cdn.brandfetch.io/domain/<domain>/<options>/<type>?c=<id>. */
function brandfetchUrl(
  domain: string,
  clientId: string,
  type: "icon" | "logo",
  options: string,
): string {
  return `https://cdn.brandfetch.io/domain/${domain}/${options}/fallback/404/${type}?c=${encodeURIComponent(clientId)}`;
}

function brandLogo(domain: string | null | undefined): Logo["brand"] | undefined {
  const clientId = brandfetchClientId();
  if (!clientId || !domain || !HOSTNAME.test(domain) || WRONG_AT_BRANDFETCH.has(domain)) return undefined;
  const tileIcon = brandfetchUrl(domain, clientId, "icon", "w/256/h/256");
  const wordmarkOk = !WRONG_FULL_LOGO.has(domain);
  return {
    // The square social icon, at twice the 40px mark's size; icons ignore the theme.
    mark: brandfetchUrl(domain, clientId, "icon", "w/96/h/96"),
    // The horizontal logo in its light version: the picture tile's ground is dark in both of
    // the site's themes. The longer side is 640px, twice the largest it is drawn.
    onDark: wordmarkOk
      ? brandfetchUrl(domain, clientId, "logo", "w/640/h/640/theme/light")
      : tileIcon,
    // The dark version, for a post's light tile (#23).
    onLight: wordmarkOk
      ? brandfetchUrl(domain, clientId, "logo", "w/640/h/640/theme/dark")
      : tileIcon,
    // When it has none (Microsoft, at the time of writing), its icon, which carries its own ground.
    tileIcon,
  };
}

export function resolveLogo(
  key: string | null | undefined,
  domain?: string | null,
  name?: string | null,
  /** For long lists that send a logo for every entry (the picker): only the round mark's address,
   *  and no Simple Icons drawing (a path of up to a few kilobytes). Nothing loads until the
   *  browser draws the mark. */
  { compact = false }: { compact?: boolean } = {},
): Logo | null {
  const icon = key && !compact ? bySlug.get(key) : undefined;
  const full = brandLogo(domain);
  const brand = full && compact ? { mark: full.mark } : full;
  if (!icon && !brand) return null;
  return {
    title: icon?.title ?? name ?? domain ?? "",
    ...(icon ? { path: icon.path } : {}),
    ...(brand ? { brand } : {}),
  };
}

/** An attacker's claim that no news outlet, company or official source has reported (#20). */
export function isClaimOnly(item: FeedItem): boolean {
  return item.trust?.status === "claimed";
}

export function withLogo(item: FeedItem): FeedItem {
  return {
    ...item,
    logo: isClaimOnly(item) ? null : resolveLogo(item.logoKey, item.domain, item.organization),
  };
}
