# Brand assets

From the owner's own brand pack (`compromised-brand-assets.zip`, added 2026-11-28), used as
supplied, not redrawn or recoloured. Only the files the site uses are kept here:

- `mark-on-light.svg`, `mark-on-dark.svg`: the mark beside the wordmark in the header
  (components/site/brand.tsx), drawn at 32px, and on the first page's social image.
- `app-icon-192.png`, `app-icon-512.png`: the web manifest icons (app/manifest.ts).

Also from the pack: `app/icon.svg` (his `favicon.svg`) and `app/apple-icon.png` (his
`app-icon-180.png`). The marks are shown with `<img>`, so the clip-path id `inside` that every
SVG in the pack reuses never collides on a page; no file was changed.
