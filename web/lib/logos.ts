// Company logos, resolved on the server. In order of preference:
//
// 1. Brandfetch's Logo API (#20), when NEXT_PUBLIC_BRANDFETCH_CLIENT_ID is set and the catalog
//    knows the organisation's web address. Only the image addresses are built here; the reader's
//    browser hotlinks them from cdn.brandfetch.io, sending our origin as the Referer, and our
//    server never downloads, proxies or caches one (Brandfetch's terms). Each asks for a 404 for
//    an unknown brand, so our own fallbacks show rather than Brandfetch's placeholder.
// 2. Simple Icons (CC0; the marks remain their owners' trademarks). The whole icon set stays on
//    the server and only the one path an event needs is sent to the browser.
// 3. Nothing: the caller draws a lettermark.
//
// An attacker claim nobody else has reported never wears the company's brand: it may not have
// been breached at all, so it gets the lettermark.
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

// Brandfetch answers these with another brand's logo (checked 2026-12-01, #20): Juniper's is
// HPE's, office.com gives Microsoft's four squares, windows.com's reads "Windows 11". A
// lettermark (or the Simple Icons mark, where it has one) is better than a wrong logo.
export const WRONG_AT_BRANDFETCH = new Set(["juniper.net", "office.com", "windows.com"]);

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
  return {
    // The square social icon, at twice the 40px mark's size; icons ignore the theme.
    mark: brandfetchUrl(domain, clientId, "icon", "w/96/h/96"),
    // The horizontal logo in its light version: the picture tile's ground is dark in both of
    // the site's themes. The longer side is 640px, twice the largest it is drawn.
    onDark: brandfetchUrl(domain, clientId, "logo", "w/640/h/640/theme/light"),
    // The dark version, for a post's light tile (#23).
    onLight: brandfetchUrl(domain, clientId, "logo", "w/640/h/640/theme/dark"),
    // When it has none (Microsoft, at the time of writing), its icon, which carries its own ground.
    tileIcon: brandfetchUrl(domain, clientId, "icon", "w/256/h/256"),
  };
}

export function resolveLogo(
  key: string | null | undefined,
  domain?: string | null,
  name?: string | null,
): Logo | null {
  const icon = key ? bySlug.get(key) : undefined;
  const brand = brandLogo(domain);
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
