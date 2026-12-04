# Bencho Pro blocks

Everything in this folder is adapted from blocks in [Bencho](https://bencho.dev) that are under
the **Bencho Pro licence**, not under this repository's MIT licence. It is kept apart from the
MIT code so it can be found, audited or replaced in one place.

What the licence says (bencho.dev/licence, last updated 12 October 2026, read 26 November 2026):
Pro blocks may be used, copied and changed in any number of things you make, and "an open
source project is fine, as long as the block is part of the thing it builds rather than offered
on its own". They may not be passed on as themselves: not sold, shared, sublicensed or published
on their own, or as part of a UI kit, component library, template, theme, starter or snippet
collection, nor used to build a library or service that hands blocks to other people, nor put
into a model-training dataset. The licence is granted to the person whose account holds Pro (the
project owner). Contributors who take new Pro blocks need their own Pro licence.

So: use these files as part of Compromised. Do not copy them out of this project into another
one, publish them as components, or relicense them under MIT. To drop Bencho Pro, replace the
files below; nothing outside this folder contains Pro block code, apart from two small CSS rules
in `app/globals.css` that this table names.

| File | Bencho block | What was kept / changed |
|---|---|---|
| `text-fade/text-fade.tsx`, `text-fade/text-fade.css` | Text fade (`text-fade`, TextReveal) | The blur-rise keyframe, expo-out easing and one-keyframe-many-delays method, with the block's comments. Words split only; press-to-replay removed; tokens mapped to ours. |
| `text-fade/arrival-fade.tsx` | Text fade (as above) | Plays the fade only for events that arrive after the page loaded, and opens their rows to their height (`.arrival` in `app/globals.css`). |
| `image-shimmer.css` | Image shimmer (`image-shimmer`) | The placeholder band of light while a picture loads; its colour prism and rim dropped. |
| `home-skeleton.tsx` (and `.skm-bar` in `app/globals.css`) | Skeleton morph (`skeleton-morph`) | Bars that breathe in colour, not opacity; the morph into content is not used. |
| `technical-details.tsx` | FAQ accordion (`faq-accordion`) | The `0fr -> 1fr` grid-row opening and the flipping chevron; state from the shadcn Collapsible. |
| `new-events-bar.tsx` | Notification widget (`notify-widget`) | The pill and its rolling "N new" swap only. |
| `theme-switch.tsx` | Theme switch (`theme-switch`) | Restyled; driven by next-themes. |
| ~~`bottom-tab-bar.tsx`, `bottom-tab-bar.css`~~ (removed 2026-12-03: every page has Home's top bar and menu sheet) | Tab bar (`tab-bar`, TabBar) | The phone and tablet bar on search and lookup (#16; the Feed it was made for is gone). Kept: icons until chosen, the name opening in a 0fr -> 1fr column, one tile chasing the chosen item on a spring (bounce 50), concentric softened corners. Changed: links in a `<nav>` with `aria-current` instead of a tablist, every item named for screen readers, our tokens, fixed above the safe area. |
| `copy-icon.tsx`, `copy-icon.css` | Copy field (`copy-field`, CopyField) | 2026-12-04: the copy icon on Copy link (the incident page and the share panel) and Copy a plain summary. Kept: the two pages merging and the check drawing itself, then running back. Dropped: the sheen through the text, the code view, the field's fill; the button stays the site's hairline command with its words. |
| `glide-tip.tsx` | Liquid tooltip (`glide-tip`, GlideTip) | The "Link copied" pill over a post's Share button (#16). Kept: one spring for the drop's progress driving height, width and lift; the words revealed inside the pill. Dropped: the goo filter, the row of buttons and the sideways glide, hover. |
| `name-chips.tsx`, `name-chips.css` | Tag input (`tag-input`, Tags) | The lookup's names field (#12). Kept: a chip lands with an overshoot, a duplicate shakes the chip already there instead of being added, a full field shakes, the first Backspace on an empty field marks the last chip and the second removes it. Changed: built on the shadcn Base UI Combobox (chips, popup, options, keyboard and ARIA), free text allowed, suggestions from our catalog filtered in the browser, framer springs replaced by CSS curves, our tokens and 2px corners. |

MIT-licensed Bencho blocks (for example Stacked bars, used by the exploitation chart) stay with
the code that uses them and carry their copyright notice there.

Added for the incident log (#18):

| File | Bencho block | What was kept / changed |
|---|---|---|
| `incident-globe/incident-globe.tsx`, `incident-globe/incident-globe.css`, `incident-globe/globe-land.ts` | Orders globe (`orders-globe`, OrdersGlobe, with its inlined Globe block) | Kept, with the block's comments: the dotted world and its even field of dots, the drag that coasts back to a slow turn, a press on a place turning the globe to it, the tag over the place under the pointer, the loop only while on screen. Changed: countries where the affected organisations are based instead of cities with orders; real counts from `GET /v1/places`; every dot in ink, solid and still (no hues for the top three, no ring-out, no pop); a chosen place holds at the centre with a plain outline; no turning on its own under reduced motion; the card, period pill, total and share bars replaced by the page's own list and a shadcn Dialog. The land bits were regenerated from the source the block names (Natural Earth 110m via world-atlas 2.0.2) because a hand copy of the block's string did not decode; same layout. |
| `incident-calendar/incident-calendar.tsx`, `incident-calendar/incident-calendar.css` | Standing calendar (`standing-calendar`, StandingCalendar) | Kept, with the block's comments: a column per week and a square per day, the sprung morph that stands the days up into bars with a wave across the weeks, faces painted back to front, pointing at a day flat or standing, drag to turn while standing, month names along the near edge, the two-icon view switch (now a shadcn ToggleGroup). Changed: real per-day counts from `GET /v1/days`; one ink ramp (`--c-heat-*`) instead of blues and violet; days before tracking began drawn as outlines; choosing a day (click or Enter) lists its incidents; arrow keys, Home and End move between days with a live region; the stats tiles and commit wording removed. |
| `company-race/company-race.tsx`, `company-race/company-race.css` | Race bars (`race-bars`, RaceBars) | "Companies hit most" in the incident log's sidebar (#18). Kept: ranked rows of a round mark, a bar against a fixed scale and the figure; rows that hold their DOM place and slide to their rank. Changed: counts of distinct incidents per period (7 / 30 / 90 days, from the API) instead of a timed race; bar colour is the calendar's blue step, not brand hues; no play button, timeline, year figure, flags or `country-flag-icons`; the overshooting spring replaced by our ease-out; rows are buttons that sift the incidents. (`periods.ts` beside it is ours, not Bencho code.) |

Added for the Home prototype (2026-12-03, branch `claude/home-experience`):

| File | Bencho block | What was kept / changed |
|---|---|---|
| `check-key.tsx`, `check-key.css` | Check key (`check-key`, CheckKey) | Ticking Home's next step. Kept: the fill opening from the middle on the pop curve, the swell, the tick drawing itself. Changed: a real checkbox named by the step, the "done" teal, 40px, an outline at rest, still under reduced motion. |
| `handled-stamp.tsx`, `handled-stamp.css` | Approve stamp (`stamp`, Stamp) | "Handled" on a service tile once its incidents are marked done. Kept: it lands oversized and fast at eleven degrees, and the tile jolts. Changed: no blur, CSS keyframes instead of framer-motion, a small round mark, no button of its own. |
| `develop.tsx`, `develop.css` | Load cards (`load-cards`, LoadCards) | Each story card comes in as it reaches the screen, its parts in turn. Kept: the rise, the slight scale and the staggered parts on the soft out curve. Changed: once, on first sight; no skeleton, no running light and no blur. |
| `week-globe.tsx` (with `dot-globe.tsx`) | Dot globe (`dot-globe`) | Home's "This week": the site's one loop, a turn in two minutes, only on screen and with the tab visible, still under reduced motion. |

`components/experience/rolling-number.tsx` follows the MIT "Rolling counter" (`rolling-counter`) and carries its notice there.
