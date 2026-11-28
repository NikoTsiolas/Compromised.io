// The brand, in one place (#18). The owner is drawing the logo; until it exists the brand is the
// typographic wordmark. When it is ready, set `mark` to the file under web/public (an SVG mark
// or a whole lockup) and its size: the header (components/site/brand.tsx), the favicon
// (app/icon.tsx) and the social image (app/opengraph-image.tsx) all read it from here, so
// nothing else changes. Do not design or generate a logo here.
export type BrandMark = {
  /** Path under web/public, e.g. "/brand/mark.svg". */
  src: string;
  /** Its intrinsic size in pixels; the header draws it 28px tall. */
  width: number;
  height: number;
  /** "mark": a symbol shown beside the wordmark; "lockup": the whole logo, wordmark included. */
  kind: "mark" | "lockup";
};

export const BRAND: { name: string; tagline: string; mark: BrandMark | null } = {
  name: "Compromised",
  tagline: "The internet’s incident log",
  mark: null,
};
