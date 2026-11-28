// The brand, in one place (#18). The owner's terminal-C pack (2026-11-28): an angular letter C
// with a terminal prompt cut into it, and his horizontal lockup with the word outlined, each in
// a variant for light grounds (#111111) and one for dark (white), kept as supplied in
// web/public/brand/. The header and footer (components/site/brand.tsx) and the first page's
// social image (app/brand-image/route.tsx) read them from here; the favicon and touch icon are
// his files (app/icon.svg, app/favicon.ico, app/apple-icon.png). To change the logo, replace
// those files.
export const BRAND = {
  name: "Compromised",
  tagline: "The internet’s incident log",
  logo: {
    light: "/brand/logo-light.svg",
    dark: "/brand/logo-dark.svg",
    // The lockup's drawing box (its viewBox).
    width: 1132.66,
    height: 160,
  },
  mark: {
    light: "/brand/mark-light.svg",
    dark: "/brand/mark-dark.svg",
    width: 442,
    height: 442,
  },
} as const;
