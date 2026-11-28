// The brand, in one place (#18). The owner's logo (compromised-brand-assets, added 2026-11-28):
// a squared letter C around a globe grid with one red square, kept as he supplied it in
// web/public/brand/ (a variant for light grounds and one for dark), beside the wordmark set in
// the site's own Helvetica stack, as his horizontal lockup does. The header
// (components/site/brand.tsx) and the first page's social image (app/brand-image/route.tsx)
// read the mark from here; the favicon and touch icon are his files (app/icon.svg,
// app/apple-icon.png). To change the logo, replace those files.
export const BRAND = {
  name: "Compromised",
  tagline: "The internet’s incident log",
  mark: {
    light: "/brand/mark-on-light.svg",
    dark: "/brand/mark-on-dark.svg",
    // The mark's drawing sits in a 512 x 512 box.
    width: 512,
    height: 512,
  },
} as const;
