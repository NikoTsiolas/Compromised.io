---
name: Compromised
description: The internet's incident log, as a calm feed. The menu and header on a blue-grey desk, the content on a near-white sheet laid over it, pictures with soft corners, counts in one deep blue and red kept for attacker claims and failures.
colors:
  sheet: "#f8f9fb"
  desk: "#e2e8ee"
  raised: "#fbfcfd"
  surface: "#ebeff2"
  picture-ground: "#ebeff2"
  ink: "#15171c"
  ink-2: "#3e434b"
  ink-3: "#5e646d"
  hairline: "#dce0e4"
  focus: "#15171c"
  claim-red: "#c81f1f"
  claim-red-soft: "#fef5f4"
  night-ground: "#09090b"
  night-desk: "#18181b"
  night-raised: "#232327"
  night-surface: "#18181b"
  night-ink: "#f5f5f4"
  night-ink-2: "#c7c7c4"
  night-ink-3: "#9c9c98"
  night-hairline: "#2a2a2d"
  claim-red-night: "#ef5a55"
  count-0: "#e3e7eb"
  count-1: "#a9bfe5"
  count-2: "#678ccf"
  count-3: "#3456a3"
  count-4: "#1d3168"
  count-untracked: "#f1f4f6"
  night-count-1: "#2e4774"
  night-count-2: "#5171ab"
  night-count-3: "#7e9fd9"
  night-count-4: "#c0d2f1"
  verdict-act: "#b45309"
  verdict-check: "#2d5bb0"
  verdict-clear: "#1f7a46"
  night-verdict-act: "#f59e0b"
  night-verdict-check: "#7ea6ec"
  night-verdict-clear: "#4fbf80"
typography:
  home-display:
    fontFamily: "Cinzel, Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "36px"
    fontWeight: 400
    lineHeight: "40px"
  home-text:
    fontFamily: "EB Garamond, Times New Roman, serif"
    fontSize: "22px"
    fontWeight: 400
    lineHeight: "28px"
  home-byline:
    fontFamily: "Josefin Sans, Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "15px"
    fontWeight: 600
  home-ui:
    fontFamily: "Inter, Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "12px"
    fontWeight: 500
    letterSpacing: "-0.15px"
  page-title:
    fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "38px"
    fontWeight: 700
    lineHeight: "44px"
    letterSpacing: "-0.025em"
  featured-headline:
    fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "34px"
    fontWeight: 700
    lineHeight: "40px"
    letterSpacing: "-0.02em"
  section-title:
    fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: "28px"
    letterSpacing: "-0.015em"
  card-headline:
    fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "17px"
    fontWeight: 700
    lineHeight: "23px"
    letterSpacing: "-0.01em"
  reading:
    fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: "27px"
  body:
    fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: "24px"
  row-title:
    fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "15px"
    fontWeight: 700
    lineHeight: "20px"
  menu:
    fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: "20px"
  small:
    fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: "20px"
  meta:
    fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: "18px"
  figure:
    fontFamily: "ui-monospace, SF Mono, SFMono-Regular, Menlo, Consolas, Liberation Mono, monospace"
    fontSize: "12px"
    fontWeight: 400
    fontFeature: "tnum"
rounded:
  hairline: "2px"
  field: "8px"
  menu-row: "10px"
  small: "12px"
  picture: "16px"
  featured: "20px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "40px"
  section: "64px"
  menu-width: "240px"
  content-max: "1560px"
components:
  command:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.small}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "36px"
  command-round:
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    size: "40px"
  choice:
    textColor: "{colors.ink-2}"
    typography: "{typography.menu}"
    height: "32px"
  choice-on:
    textColor: "{colors.ink}"
  menu-row:
    textColor: "{colors.ink-2}"
    typography: "{typography.menu}"
    rounded: "{rounded.menu-row}"
    padding: "0 12px"
    height: "40px"
  menu-row-current:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink}"
  side-menu:
    backgroundColor: "{colors.desk}"
    width: "{spacing.menu-width}"
  featured-picture:
    backgroundColor: "{colors.picture-ground}"
    rounded: "{rounded.featured}"
  post-card:
    rounded: "{rounded.picture}"
  latest-thumbnail:
    backgroundColor: "{colors.picture-ground}"
    rounded: "{rounded.small}"
    width: "96px"
  term-popover:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.sheet}"
    typography: "{typography.small}"
    rounded: "{rounded.small}"
    padding: "14px"
  report-popover:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.small}"
    padding: "16px"
  note-field:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: "8px 10px"
  text-field:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.menu-row}"
    height: "44px"
  tab-bar:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink}"
  tab-bar-current:
    backgroundColor: "{colors.desk}"
    textColor: "{colors.ink}"
---

# Design System: Compromised

## Home: copied from The New Yorker's web home (2026-12-03, branch claude/home-rebuild)

The owner, 2026-12-03: "copy it one for one color and all then we'll modify … just copy the link
i gave you" (Mobbin: The New Yorker web). Values below were measured from newyorker.com's own
computed styles in Chromium at 1440x900 and 390x844 on 2026-12-03 (raw dumps:
`.scratch/v1/home-rebuild/newyorker/measure.json`, `measure2.json`, outside git). They are the
source of the `--ny-*` tokens in `app/globals.css` (`.tny`). The owner's four-colour scheme is set
aside for this build. Not copied: their name, logo, words, pictures and licensed typefaces.

| Role | Theirs (measured) | Ours |
|---|---|---|
| Ground | `#FFFFFF` | `--ny-bg #ffffff` |
| Ink | `#000000` | `--ny-ink` |
| Dek | `#333333` | `--ny-dek` |
| Byline | `#121212` | `--ny-byline` |
| Hairline | 1px `#E5E5E5` (most rules); 1px `#333333` (a few) | `--ny-rule`, `--ny-rule-strong` |
| Rubric | `#DB3334` | `--ny-rubric` (the verdict word) |
| Masthead button | `#0879BF`, white 12px/500, 23px tall, 3px corners | `--ny-cta` ("Choose services") |
| Promo band | `#F6F4EF` | `--ny-band` (the reader's own module) |
| Dark band | `#000000`, white words | `--ny-dark` (Fix these today) |
| Footer | `#121212`; links `#A2A2A2` 14/24 500 | `--ny-footer`, `--ny-footer-link` |
| Carousel dots | 8px, `#000` current, `#E5E5E5` others | `--ny-dot` |

| Text | Their face (licensed) | Size / line / weight (1440) | Phone | Our stand-in (Google Fonts) |
|---|---|---|---|---|
| Lead headline | Irvin Heading Pro | 36/40 400, caps by design | 28/32 | Cinzel 400, uppercase |
| Section head | Irvin Heading Pro | 28/32 400, centred | 24/28 | Cinzel |
| Rubric | Irvin Text | 12/16, `#DB3334` | same | Cinzel 12/16 uppercase |
| Card headline | TNY Adobe Caslon Pro | 22/28 400 | same | EB Garamond 400 |
| Lead dek | TNY Adobe Caslon Pro | 21/28, `#333` | 19/26 | EB Garamond |
| Card dek | TNY Adobe Caslon Pro | 17/24, `#333` | same | EB Garamond |
| Byline | Neutraface New Yorker | 15/17 600, `#121212` | same | Josefin Sans 600 |
| Navigation, masthead links | Graphik | 12/15 500, -0.15px | same | Inter 500 |

Font matches were made against crops of their own rendered text at these sizes:
`.scratch/v1/home-rebuild/newyorker/font-match.png` (Forum, Marcellus, Italiana, Bodoni Moda and
Libre Caslon Display tried for Irvin; Libre Caslon Text and Crimson Pro for Caslon; Jost, Outfit
and League Spartan for Neutraface; Hanken Grotesk, Figtree and Public Sans for Graphik).

Layout measured at 1440: side margins 64px (24px at 390); masthead 64px (56px on phones), mark
centred, links and button at the right, one hairline under it; lead: words centred in a 500px
column in the left half, 488x732 (2:3) picture in the right half, 24px above; section navigation
centred under the lead between hairlines; carousel columns 283px with 32px gutters split by
vertical hairlines, 4:3 pictures (283x212), the row running off the window's right edge, dots
under it; feature unit: words centred left, a 584px square picture right (or flipped); full-width
`#F6F4EF` and `#000` bands inside the margins; footer `#121212` with the mark centred over
columns of links.

Slots: lead = the featured incident (the verdict as rubric, the first step as dek, what it is about
as the bold byline, the one action in their "Listen" pill); "Support …" strip = this week's count
with a small globe; "Today's Mix" and "The Lede" carousels = the themed rows; the `#F6F4EF` band =
the reader's module (the globe as illustration, the picker or their services and next step as the
words); feature unit = a second pictured incident; the black band = Fix these today; "The Latest"
= the rest of the log. Motion: theirs is near none (hover underlines, carousel dots); ours keeps
the handled stamp, rolling counts, smooth carousel paging and the slowly turning globe, all off
under reduced motion. No dark theme on theirs; ours is a plain inversion on `#121212`.

## Overview

**Creative North Star: "The Four-Answer Feed"**

A calm feed that answers four plain questions per incident, never a security news front page. One featured incident is told large, the latest sit beside it, then rows by what a reader should do. Every post, at every size, gives its answers in the same order and the same words: what happened, who is affected, how sure we are, what to do. The look is quiet on purpose: the menu and header on a blue-grey desk, the content on a near-white sheet laid over it, pictures with soft corners, and words before decoration. It refuses the security-news default of a dense headline wall with category tags, tickers and threat imagery.

The shell is a light left menu beside content that uses the whole width, with the owner's lockup centred over the content and search at the right. Density is a reading density, not a dashboard's: spacing separates where a box would elsewhere, a hairline parts the large blocks, and the instruments (globe, calendar, charts) live on Trends, not on the first page.

Colour was decided on 2026-12-02: the owner chose option C, "desk and sheet", from three token sets shown side by side (the owner's words on the site before it: "a bit too white"). The sheet is the layout's ground, not a card: everything a reader reads sits on it, the menu and header sit on the desk around it, and nothing else is boxed. Counts are one deep blue ramp on Trends; red stays for attacker claims and failures.

**Key Characteristics:**
- A near-white sheet on a blue-grey desk, cool greys for what is held, deep blue only for counts, red only for claims and failures.
- The Helvetica Neue system stack throughout; monospace only for times, counts and identifiers.
- Pictures carry the page: 20px featured, 16px cards, 12px thumbnails, no frames around cards.
- A 240px left menu, content up to 1560px, a bottom bar and a menu sheet on phones.
- Two control styles only: a choice (underlined words) and a command (hairline pill).
- Flat: one shadow on the floating phone bar, a soft one on popovers, none elsewhere.

## Colors

Desk and sheet (option C, the owner's choice on 2026-12-02): cool near-neutrals carry everything, red is a signal, and deep blue counts only where something is counted. Every pair is measured by `web/scripts/contrast.mjs`, which fails below its floor.

### Primary
- **Claim Red** (claim-red): attacker claims, failing sources and error messages, and nothing else. A claim's trust wording is set in it wherever it appears; a claim never shares its colour with a count. Darker than the white-ground red (#d92727) so it keeps AA on the tint: 5.43:1 on the sheet, 4.63:1 on the desk.
- **Claim Red, Night** (claim-red-night): the red lifted for the dark theme (5.9:1).
- **Claim Red Soft** (claim-red-soft): the faint tint behind a claim where one needs a ground.

### Secondary
- **Count ramp** (count-1 to count-4, with count-0 for "none recorded" and count-untracked for days with no data): since 2026-12-03 one plain grey ramp, light to black (white in the dark), for 1, 2, 3 and 4 or more; no hue.

- **Verdict colours** (verdict-act, verdict-check, verdict-clear): since 2026-12-03 the owner's scheme: Act now a filled red mark, Worth checking a red outline, No action needed an ink outline, Not enough known yet a dashed grey mark, each with its own icon and label (see the colour scheme below). Only in the mark, the chip and the 3px rule, never as a fill.

### Neutral
- **Sheet** (sheet): the ground of everything a reader reads: the page's content and the footer, laid on the desk with a 20px rounded top-left corner beside the menu (both top corners on phones, where the sheet runs full width under the header).
- **Desk** (desk): the menu's ground and the header's, and the phone menu sheet's. The body's own background, so it shows wherever the sheet does not reach.
- **Raised** (raised): anything lifted off the sheet or the desk: the menu's current place, the search pill and the theme switch, text fields, popovers and the chart's tooltip, and the phone tab bar's own fill.
- **Surface** (surface): anything held or pressed on the sheet (a pressed pill, the advice box, a logo chip's ground).
- **Picture Ground** (picture-ground): a picture's waiting ground, the ground of a logo shown whole and of the designed no-picture tile, one step below the sheet so a white-box logo still shows its edge.
- **Ink** (ink): headlines, titles, the words of a post; 17.0:1 on the sheet, 14.5:1 on the desk. Also the focus ring.
- **Ink 2** (ink-2): running text, purpose lines, menu rows at rest; 9.45:1 on the sheet, 8.06:1 on the desk.
- **Ink 3** (ink-3): metadata (kind and who, dates, captions, the guidance caution); 5.66:1 on the sheet, 4.83:1 on the desk, 5.16:1 on the surface.
- **Hairline** (hairline): the one rule between large blocks, the incident page's row dividers, and the command's border.
- **Night Ground, Desk, Raised, Surface, Ink 2, Ink 3, Hairline** (night-*): the dark theme behind the switch. In the dark the sheet is the darker, recessed panel (#09090b) inside a lighter desk (#18181b).

### Named Rules
**The Desk-and-Sheet Rule.** There are two grounds and only two: the desk (menu, header) and the sheet (everything read). The sheet is the layout's ground, not a card: it carries no border or shadow, nothing inside it is boxed to imitate it, and no third tinted panel is laid on it. A control that must lift (a field, a popover, the tab bar) takes the raised fill, never a mix of ink over the page, which reads as dull grey on a tint.

**The One-Hue-Per-Job Rule.** Plain greys do the work. Since 2026-12-03 the only colours are the owner's black, `#3D0000`, `#950101` and red (below); Trends counts in a grey ramp; no further colour enters without the owner.

**The colour scheme (set by the owner, 2026-12-03).** "get rid of the fucking purple and orange … this is the color scheme": black `#000000`, `#3D0000`, `#950101` and red `#FF0000`, with white and plain untinted greys as neutrals. No other hue anywhere. This replaces the hue table of the round 4 audit (orange, violet, green, deep blue, teal), which stays in the history in `docs/wiki/design-direction.md`. The lead's picks under it, not yet confirmed by the owner and kept in the tokens of `app/globals.css` so they are easy to change:

| Colour | Light theme | Dark theme | Used for, and only this |
|---|---|---|---|
| White `#ffffff` | The page, raised cards | Ink | Grounds, and words on black or `#950101` |
| Greys (untinted) | Desk `#f2f2f2`, rules `#e0e0e0`, picture ground `#ededed`, ink-2 `#333333`, ink-3 `#5c5c5c` | Cards `#0f0f0f`, surfaces `#141414`, picture ground `#1a1a1a`, rules `#2b2b2b`, ink-2 `#cccccc`, ink-3 `#a3a3a3` | Neutrals; Trends' count ramp |
| Black `#000000` | Ink; "done" (a black tick); evidence; No action needed's outline | The page | Words, done, evidence |
| `#3D0000` | Not used | The desk (menu and header) | The dark desk only; red words never sit on it (4.38:1) |
| `#950101` | Red words, links, filled buttons, Act now's filled mark and Worth checking's outline | Filled buttons only (white words 9.20:1); never words on black (2.28:1) | Asking something of the reader; attacker claims |
| Red `#FF0000` | Marks and large shapes only (4.00:1 on white, too low for words) | Red words (5.25:1 on black), Act now's mark and Worth checking's outline | The brand mark, globe marks, the dark theme's red |

**Verdicts by shape, not hue alone.** Act now: a filled red mark, the triangle icon, bold label. Worth checking: the same red as an outline, the magnifier icon, bold label. No action needed: an outlined ink mark, the check icon, medium label. Not enough known yet: a dashed grey mark, the clock icon, medium label. Measured pairs (light / dark): white on the Act now mark 9.20 / 4.00:1 (an icon, needs 3:1); Worth checking's words on the card 9.20 / 4.79:1; No action needed's words 21.00 / 19.17:1; white on a filled button 9.20:1 in both. `node scripts/contrast.mjs` checks every pair.

**Where colour may appear, and fills (2026-12-03).** The owner on Home's orange featured block: "do you seriously think this looks good. the orange?" Colour appears only in small parts: the verdict chip or mark, a thin rule or edge (3px), and the primary action button. It is never the fill of a card, tile, poster, block or widget, in red either. A picture-less incident sits on the picture ground with the organisation's real logo in ink at a good size, or its name over the kind's mark when no logo exists, and the verdict as a 3px edge along the top (`PostPicture`, on every page). On Home the featured slot shows only an incident with a real picture; with none, the first row leads.

**The Colour-Means-One-Thing Rule** (2026-12-02; colours replaced 2026-12-03). Every colour on the incident page answers one question: red (`#950101`, `#FF0000` in the dark) is how much an incident asks of customers, together with the mark's shape and icon, and marks attacker claims; black is how sure the reports are (the gauge, the timeline's dots) and a step done; greys are everything else. Solid colour lives in marks, icons, bars, dots and figures, never as a fill behind text.

**The Verdict Rule.** The owner turned down the mocks' tinted verdict band on 2026-12-02 ("no ai vibe coded shit like the background hue colros"). A status is carried by type size and weight, the word itself, a small solid mark and a full-width rule in its hue; no panel, tile or card is filled with a pale tint of a status colour, and no coloured edge runs down one side of a box.

**The Claim Red Rule.** Red marks an attacker claim or a failure and nothing else: never a count, a brand accent, a link or a highlight.

## Typography

**Display Font:** Helvetica Neue (with Helvetica, Arial, sans-serif)
**Body Font:** Helvetica Neue (the same stack)
**Label/Mono Font:** ui-monospace (with SF Mono, Menlo, Consolas), for times, counts and identifiers only

**Character:** One sans in a short ramp of bold headlines and regular reading text, set tight at the top and loose in the body. Plain, newsprint-calm, nothing styled.

### Hierarchy
- **Page title** (700, 38px/44px, -0.025em; 30px/36px on phones): a page's one heading (Trends, Everything, a theme, an incident, a calm page).
- **Featured headline** (700, 34px/40px from extra-wide, 30px/36px from small, 24px/29px on phones, -0.02em): the featured incident's headline, white over the picture's foot.
- **Section title** (700, 22px/28px, -0.015em): Latest and each theme row's title.
- **Card headline** (700, 17px/23px, -0.01em, two lines at most): a card's headline.
- **Reading** (400, 17px/27px): the incident page's answers and the calm pages' sentences; lines held to 68ch.
- **Body** (400, 16px/24px): the featured post's what-happened (three lines), a page's purpose line.
- **Row title** (700, 15px/20px): Latest rows' headlines, the incident page's part names (15px/22px), block titles on Trends. A row's purpose line is 15px/22px regular.
- **Menu** (400, 15px/20px; 500 for the current place): menu rows and choices.
- **Small** (400, 14px/20px): a card's one line, commands, the footer, term explanations.
- **Meta** (400, 13px/18px): kind and who, how sure, captions, the guidance caution, the menu's Themes heading (bold, ink-3).
- **Figure** (mono, 12px, tabular figures): times and counts inside meta lines; 13px on the incident page.

### Named Rules
**The One Face Rule.** Helvetica Neue through the system stack, no shipped font files: a standing decision in PRODUCT.md. The finish review recommended self-hosting a face for a consistent rendering across platforms; that is an open recommendation for the owner, not adopted.

**The Mono-for-Figures Rule.** Monospace sets times, counts, scores and identifiers inside a sentence, never a label or a heading.

## Layout

The shell is a two-column grid from 1024px: a 240px menu on the surface grey, running the page's height with the menu itself held in view, and the content beside it. The content is centred up to 1560px with gutters of 16px, 24px from 640px and 40px from 1024px; the header, the page and the footer share that one width so their edges line up. The header is three columns: an empty start, the lockup centred, search (and the theme switch) at the end.

Home's top part (v1 layouts, #29, mocks A to C) depends on whether the reader has said what they use. With nothing chosen: one slim row under a hairline, "See the apps and shops you use first" and Choose your services, never a panel (one line and a short Choose button on a phone, so an incident still shows in the first screen). With services chosen (on the account, or kept in the browser): Your services, a grid of neutral tiles (raised fill, hairline, 12px corners) each with the company's mark, its name and the most pressing verdict among its incidents in our log as a verdict tag, or "No reports in our log" in ink-3 (never "safe" or "looks fine"); then, under a hairline, the incident that most asks something of them: an optional greeting by display name (34px bold, only when one is set), one sentence, the picture beside the headline and its verdict tag, and "Next:" the first unticked step between hairlines with Continue; then For you, cards with "Because you use X" above each, two wide or three. An incident shown up there is not shown again below. The service picker (/services) is a 44px "What do you use?", a search field, a grid of name tiles (an ink border and a check when chosen) and, beside it from 1024px behind a hairline, the reader's list with Done, show my Home.

The first page puts the featured incident and Latest side by side from 1024px (about 1.75 to 1, Latest at least 300px, a 48px gap, 64px from 1280px), then a hairline (56px above, 48px below), then theme rows 64px apart. A theme row's title and purpose line sit at the left with See all and previous/next at the right; its cards are one scroller: three visible on a desktop paging by three, two from 640px, and 82% wide on a phone so the next card peeks in, snapping whole. Everything, the themes and My services show the same cards in one to four columns (24px across, 48px down).

The incident page (v1 layouts, #29, direction D1, the owner's pick on 2026-12-02) is one page with no tabs. The header holds the publisher's own headline (34px), who was hit, the kind and dates in ink-3 under it (never an eyebrow above it) and the actions, with the picture at 380px beside them from 1280px; narrower, a photo follows What to do, so the headline, the verdict and the first step come first. The top band (the owner, 2026-12-02: "the how sure this is should be towards the top as well as the globe") runs the full width between a 3px rule in the verdict's hue and a hairline: the verdict (mark and level 40px bold, the reason 20px medium, one short caution line), the evidence gauge with its trust words, and the globe with the place named, side by side from 1280px; below that the verdict takes the row and the two read-outs sit side by side under it. What to do follows directly, then what happened and what was involved beside the side column; the timeline and the details sit side by side across the full width. Section headings carry no icon tiles. Then two columns from 1024px: the main one up to 760px leads with What to do (tickable steps parted by hairlines), then What happened, What was involved (neutral tiles: raised fill, hairline, an icon and a plain label), How sure this is, the Timeline and the reactions, its parts 56px apart under 22px headings; the side column (up to 340px, 64px away) holds Are you affected?, the organisation's record in our log, related incidents, a link to pass on and the reports, each under a hairline. On a phone the side column follows the main one.

Below 1024px the menu becomes the Bencho tab bar at the foot (Home, Everything, My services, Trends, then Menu), and Menu opens the whole list, the theme switch and Sign in in a sheet from the left, up to 320px wide. The footer clears the bar.

### Named Rules
**The Spacing-Not-Boxes Rule.** Spacing and the occasional hairline separate blocks; cards and sections carry no frame or fill.

**The Said-Once Rule.** A fact appears once per page: an incident shows once on the first page, and the counting rule is said once on Trends.

## Elevation & Depth

Flat. Depth comes from the sheet against the desk and from pictures, not from shadows. Two exceptions are functional: the floating phone tab bar, which must read above scrolling content, and popovers, which keep shadcn's soft default. The featured band is a legibility shade, not depth.

### Shadow Vocabulary
- **Floating bar** (`box-shadow: 0 0 0 1px color-mix(in srgb, var(--c-ink) 8%, transparent), 0 6px 24px -8px color-mix(in srgb, var(--c-ink) 30%, transparent)`): the phone tab bar only.
- **Popover** (Tailwind `shadow-md`, with a 1px hairline ring): the term explanation and the report form.

### Named Rules
**The Legibility Shade Rule.** The only gradient is the fade under the featured headline: ink at 86% at the foot, 80% to 62% of its height, clear above, so white text keeps at least 7.5:1 over any photo. When the picture is a logo shown whole or the organisation's mark, the fade goes and the headline sits under the picture in ink.

## Shapes

Soft, rounded pictures in three sizes that say how large a post is: 20px for the featured picture, 16px for card and incident-page pictures, 12px for Latest thumbnails and for popovers. Menu rows round at 10px, the note field at 8px, commands and icon buttons are full pills or circles. Cards themselves have no frame: the picture is the only shape. A picture too small for its frame (under 60% of its width) is shown whole, centred on the picture ground with padding, rather than blown up and cropped; with no photo, the organisation's mark or name sits on the picture ground.

## Components

### Buttons (the command)
Quiet and certain: one style for every action.
- **Shape:** a hairline pill (full radius), 36px high, 16px across.
- **Default:** transparent, ink text at 14px medium, hairline border; an icon at 16px before the words when it helps.
- **Hover / Focus:** the border turns ink over 140ms; focus is a 2px ink outline 2px out. A pressed toggle (Watching) keeps an ink border.
- **Round (icon) command:** a 40px hairline circle with an 18px arrow, for a row's previous and next; disabled at an edge, its arrow in ink-3.
- **Uses:** See all, Watch, Share, Copy a plain summary, Open the sources, Report a problem, Send the report, a chip that clears a filter on Trends.

### Choice
- **Style:** words in ink-2 at 15px, no fill, pill or border; the chosen one in ink, underlined 1px at 6px offset.
- **Uses:** Everything's order (Latest, Trending) and any pick-one list.

### Navigation
- **Side menu:** rows of an 18px icon and a word on the desk, 40px high with 10px corners; at rest ink-2, hover ink, the current place on the raised fill in ink at weight 500. Themes sit under a small bold ink-3 heading, indented to the words. Sign in at the foot.
- **Back:** every inner page has one way back, in the header's start column across from search: a raised pill with a chevron and the destination's name ("Everything") from 768px, a 40px raised circle with the chevron on phones, named "Back to <place>" for assistive technology. It is the browser's own Back when the reader came from within the site, so they land on the list they left at their scroll position; with no such history (a shared link, a new tab) it links to the page's parent (Home; Everything for a filtered Everything). Changing a tab on an incident or Everything's order replaces the address, so Back never has to undo it. One level only: no breadcrumb.
- **Phone:** the Bencho tab bar, a softened-square bar on its own raised fill with a hairline ring and the floating shadow, and one desk-coloured tile sliding under the chosen item, which opens to show its name; Menu opens the menu sheet (on the desk).

### Featured post (signature)
The picture at 16:10 (4:3 on phones) with 20px corners, the kind-and-headline band over its foot on the legibility shade, the headline in white. Under it: what happened (three lines), kind and who, how sure and first reported, what to do.

### Latest row
A 96px thumbnail at 4:3 with 12px corners, then the headline (15px bold, three lines at most) and one meta line: how sure (red for a claim) and when.

### Post card
The picture at 3:2 with 16px corners, the headline, one line of what happened, kind and who, how sure and when, then what to do in its compact form. No frame; the whole card is one link through its headline.

### What to do
On a post: a source's advice behind a quote icon, "What to do, from the source:"; general guidance behind an info icon, always with its caution in ink-3 under it; with neither, "What to do: no source has said yet." in ink-3.

On the incident page: a source's advice first, quoted and credited; then the general guidance as a checklist. Each step is a 24px checkbox (7px corners, ink-3 border; ticked, an ink fill with a check in the sheet's colour), its title (17px medium), detail (15px ink-2), "Why:" (14px), and a meta line with the effort, the guidance it comes from and, only above zero, how many people have done it. The caution sits under the list, with the AI tag when a model chose the steps. One primary button, Mark as handled; once every step is ticked, "Handled" and Untick all. No progress bar, ring, percentage or points (the owner: "Definitely no progress or points").

### Share sheet and shared link
Signed in, Share opens a popover (16px corners, raised): "Who it says it is from" as two bordered choices (an ink border on the chosen one), "Shared by <display name>" by default or "Share anonymously", then Copy link (primary) and Share… (the device's sheet). With no display name, the named choice is disabled and says where to set one (My services). The shared page (/s/<token>) opens with one plain line, "Shared with you by Sam" (or "Shared with you"), under a hairline; then the headline, the verdict, the steps (ticked in the opener's browser) and a link to the full incident; beside it, what Compromised is with Choose your services, the reports and when the link ends. No tinted banner and no note (the API has none).

### Score gauge, progress tracker, dot globe (Bencho Pro, adapted)
- Score gauge (components/bencho-pro/score-gauge.tsx): evidence confidence as a read-out meter, 0 to 100, ticks on the evidence blue ramp, the API's trust wording as its band, and "How sure the reports are. Not how serious it is, and not about you." under it. It sweeps up once on first sight; the figure is the real score from the first paint. In How sure this is, beside the facts.
- Progress tracker (progress-tracker.tsx): What to do as one card the width of the main column: "n of m done", a 10px bar in done green, 28px circles, wrapping 17px step titles, time and people as small chips, "Why and where from" behind a disclosure, Mark all as done / Untick all. Saved ticks are drawn as they are; motion plays only for a change made on the page.
- Dot globe (dot-globe.tsx, place-globe.tsx): the organisation's stated country at the Trends globe's point, a 5px mark and ring in the verdict hue, "Based in" and the name beside it; under the picture on a desktop, after What to do on a phone; none without a country. Turns to the place once, then rests; drag to turn.

### Teams and email
Teams (/teams, /teams/<id>) use the same sheet and controls as My services, without the mocks' tinted tiles and panels: a 44px title, one line of who and where it posts, then the tools at a glance as neutral tiles with a verdict tag (or "No incidents in 30 days"), the incidents that could affect them, and beside them, for owners, where we post, colleagues' weekly email and the people in it, each under a hairline. Every change is a plain form post. "None of this means your company was affected" is said once, beside the count. Email links (/email/unsubscribe, /email/never, /teams/confirm) are one short page each with one primary button; opening them changes nothing.

### Reactions
Hairline pills with a line icon and the word (Useful, Not useful, Thanks, Surprised, Angry, Done), never emoji; a count in ink-3 only when above zero; a pressed reaction takes an ink border on the raised fill. Signed out they are plain counts with "Sign in to react". Views sit beside them, an eye icon and the real count, shown once there are some.

### Term
A term or CVE number stays as written with a dotted ink-3 underline; hover, press or keyboard opens an ink popover (12px corners, white text) with the term, its plain sentence and All terms.

### Inputs / Fields
- **Style:** a text field (sign-in, My services, search) is 44px, a hairline border on the raised fill, 10px corners, 16px text; the report form's note sits inside its raised popover with a hairline border on no fill, 8px corners, 14px text.
- **Focus:** the border turns ink. Radios take the ink accent.
- **Error:** one line in claim red under the form.

## Do's and Don'ts

### Do:
- **Do** give every post its four answers in order: what happened, who is affected, how sure we are (in the API's trust words, never a number on a post), what to do.
- **Do** use one list treatment for posts: the card, wherever a post is met outside the first page's featured and Latest.
- **Do** use only the two control styles: a choice (underlined words) and a command (hairline pill, or its round icon form).
- **Do** give every widget, row and page a one-line purpose that says what it holds.
- **Do** put kind and who in a quiet ink-3 line under the headline.
- **Do** keep pictures at 20px featured, 16px cards and pictures, 12px thumbnails and popovers.
- **Do** keep the shell at a 240px menu and content up to 1560px, with the tab bar and menu sheet on phones.
- **Do** set red only for attacker claims and failures.
- **Do** put what is read on the sheet and the menu and header on the desk; lift a field, a popover or the tab bar on the raised fill.

### Don't:
- **Don't** use glow, gradient washes, decorative dots or uppercase mono labels (the owner's bans). The featured fade is a legibility shade, nothing more.
- **Don't** put a kicker or eyebrow above a heading.
- **Don't** write a caption that repeats its heading.
- **Don't** add a third control style, a framed card, or a box where spacing can separate.
- **Don't** put the globe, calendar or charts on the first page; they belong on Trends.
- **Don't** add a hue beyond the count blue, the verdict hues and the claim red, or use the count blue outside Trends or a verdict hue outside the verdict.
- **Don't** fill a panel, tile or card with a pale tint of a status colour, or run a coloured edge down one side of a box (the Verdict Rule).
- **Don't** frame the sheet, give it a shadow, or lay a third tinted panel on it.
- **Don't** ship a font file or a display face without the owner's decision.
- **Don't** show a photo on an attacker claim; its mark stands in.
