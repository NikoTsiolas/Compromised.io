---
name: Compromised
description: The internet's incident log. Near-black ink on white, hairline-framed rounded cards, one muted red.
colors:
  attacker-red: "#b0322b"
  attacker-red-soft: "#fbeeec"
  paper-white: "#ffffff"
  bench-grey: "#f7f7f5"
  ink: "#111111"
  ink-2: "#3a3a38"
  ink-3: "#62605c"
  hairline: "#e4e2dd"
  hairline-strong: "#111111"
  focus: "#111111"
  heat-0: "#efeee9"
  heat-1: "#928e87"
  heat-2: "#68645d"
  heat-3: "#3e3b37"
  heat-4: "#111111"
  heat-untracked: "#c9c6bf"
typography:
  display:
    fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "26px"
    fontWeight: 700
    lineHeight: "26px"
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: "24px"
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "16px"
    fontWeight: 700
    lineHeight: "21px"
    letterSpacing: "-0.01em"
  title-instrument:
    fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "15px"
    fontWeight: 700
    lineHeight: "20px"
  body-card:
    fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: "22px"
  body:
    fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: "20px"
  label:
    fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: "18px"
  figure:
    fontFamily: "ui-monospace, SF Mono, SFMono-Regular, Menlo, Consolas, Liberation Mono, monospace"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: "16px"
    fontFeature: "tnum"
  tagline:
    fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "11px"
    fontWeight: 500
    lineHeight: "12px"
    letterSpacing: "0.08em"
rounded:
  hairline: "2px"
  bar-top: "4px"
  inner: "12px"
  frame: "16px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  gutter: "16px"
  card-pad: "20px"
  lg: "24px"
  xl: "32px"
  xxl: "40px"
  rail-gap: "48px"
components:
  incident-card:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink}"
    typography: "{typography.title}"
    rounded: "{rounded.frame}"
    padding: "20px"
  widget-card:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink}"
    typography: "{typography.title-instrument}"
    rounded: "{rounded.frame}"
    padding: "20px"
  media-frame:
    backgroundColor: "{colors.bench-grey}"
    rounded: "{rounded.inner}"
  details-panel:
    backgroundColor: "{colors.bench-grey}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.inner}"
    padding: "4px 16px 12px"
  avatar:
    rounded: "{rounded.pill}"
    size: "40px"
  filter-pill:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "36px"
  filter-pill-hover:
    backgroundColor: "{colors.bench-grey}"
    textColor: "{colors.ink}"
  filter-pill-pressed:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper-white}"
  watch-pill:
    backgroundColor: "{colors.bench-grey}"
    textColor: "{colors.ink-2}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 12px"
    height: "32px"
  watch-pill-pressed:
    textColor: "{colors.ink}"
  button-outline:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0 14px"
    height: "28px"
  button-outline-hover:
    backgroundColor: "{colors.bench-grey}"
  icon-button-round:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.pill}"
    size: "36px"
  toggle-period:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink-3}"
    rounded: "{rounded.pill}"
  toggle-period-pressed:
    textColor: "{colors.ink}"
  new-events-bar:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper-white}"
    typography: "{typography.label}"
    rounded: "{rounded.hairline}"
    height: "36px"
  new-events-bar-hover:
    backgroundColor: "{colors.ink-2}"
  nav-tab:
    textColor: "{colors.ink-3}"
    height: "44px"
  nav-tab-current:
    textColor: "{colors.ink}"
  trust-line:
    textColor: "{colors.ink-3}"
    typography: "{typography.label}"
  trust-line-claimed:
    textColor: "{colors.attacker-red}"
  action-row-item:
    textColor: "{colors.ink-2}"
    typography: "{typography.label}"
  place-row:
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    height: "40px"
---

# Design System: Compromised

## Overview

**Creative North Star: "The Instrument Log"**

Compromised reads like a well-kept log with gauges beside it: near-black ink on a white ground, figures set in monospace so they line up and read as data, and every incident in a white card with a hairline edge and soft 16px corners. The first page is one centre column of large, picture-first incident cards with three instrument cards (where, when, how often) in a rail beside it. Nothing is set as a front page; no publisher headline leads, and incidents are named for what happened.

The card family follows the owner's reference (a community feed of rounded image-first cards) with the site's own twist: white with a hairline instead of a dark slab, no shadow, and nothing about engagement. The cards carry only honest signals: how many outlets reported, Details, Share, Watch. Colour is almost absent: one ink ramp carries every count, and one muted red is kept for the three things that must stand apart (attacker claims, live state, spike months). Motion is short and functional, eased on one curve, and zeroed under reduced motion. The owner's standing rule governs everything that might decorate: "no vibecoded signs and such please. no glowing dots."

Light is the default for every visitor; dark sits behind the header toggle and flips every token, including the count ramp, whose anchor inverts so more is lighter.

**Key Characteristics:**
- White ground, near-black ink, hairline borders; no fills, shadows or slabs to hold things apart.
- Rounded hairline frames (16px) for cards and widgets, 12px inside them, pills for controls.
- Helvetica Neue through the system stack; no shipped font files.
- Monospace only for figures, times, dates, counts, scores and identifiers.
- One ink ramp for every quantity; one muted red for claims, live state and spikes.
- Flat: no shadows, glows, blurs, gradients or pulsing.

## Colors

A near-monochrome palette: white paper, three inks, a warm grey hairline, one ink ramp for counts and a single muted red.

### Primary
- **Attacker Red** (attacker-red): the only hue in the system. Used for the "Claimed by attackers, not confirmed" trust label, the live ingestion square and its failing states, the Feed's "Live" tag, and spike months in the exploited-flaws chart. Dark theme lifts it to a lighter coral so it holds contrast on near-black.
- **Attacker Red Soft** (attacker-red-soft): the red's ground, for the sample-data banner and attacker-name chips only.

### Neutral
- **Paper White** (paper-white): the page, every card and widget, canvases. Pure white, never tinted; cards are the same white as the page and are told apart only by their hairline.
- **Bench Grey** (bench-grey): the one surface step: the Watch pill's ground, the open Details panel, the picture frame before an image loads, pill and outline-button hover, popovers.
- **Ink** (ink): headings, incident names, scores, the pressed filter pill, the new-events bar, the current nav tab's underline, focus rings.
- **Ink 2** (ink-2): what-happened text, instrument sentences, unpressed pills, action-row controls.
- **Ink 3** (ink-3): metadata and time lines, captions, the outlet count, unselected nav tabs, empty and error states.
- **Hairline** (hairline): every border and rule: card and widget frames, the round search button's edge, the header's bottom rule, place rows, the calendar's chosen-day rule.
- **Hairline Strong** (hairline-strong): a full-ink rule for the rare edge that must read as a stop; also the pressed outline toggle's border.

### Count Ramp
- **Heat 0 to Heat 4** (heat-0 … heat-4): one ink hue from rule grey to ink, for 0, 1, 2, 3 and 4-or-more incidents on a day. The first filled step clears 3:1 on white. Always shown with a key in words.
- **Heat Untracked** (heat-untracked): an outline colour only, for days before tracking began.

Event tiles (the picture stand-in, and the ground of the lettermark avatar) take one of five near-white grounds (stone, sage, slate, sand, clay), picked by organisation name so one company always looks the same, each a small step off the page with a 1px inner ink hairline at 8%. They are a fixed set, not a palette for new uses.

### Named Rules
**The One Red Rule.** Attacker Red marks attacker claims, live state and spike months, and nothing else. If a red element is not one of those three, it is wrong.

**The Words-Not-Hue Rule.** Trust statuses differ by glyph (an 8px square: filled, half-filled, dashed outline) and by wording, never by colour; only "claimed" turns red.

**The Hollow Unknown Rule.** Days before tracking are drawn as outlines, never filled. Absence of data and a count of zero must never look alike.

## Typography

**Display Font:** Helvetica Neue (with Helvetica, Arial, sans-serif)
**Body Font:** Helvetica Neue (same stack; there is one sans)
**Label/Mono Font:** ui-monospace (with SF Mono, Menlo, Consolas, Liberation Mono)

**Character:** One Swiss sans in bold and regular does all the talking; the monospace is a tabular instrument face that appears only where a value is read as data.

### Hierarchy
- **Display** (bold, 26px desktop / 22px phone, tight tracking): the "Compromised" wordmark only.
- **Headline** (bold, 20px/24px): section titles such as "Latest incidents".
- **Title** (bold, 16px/21px, -0.01em, pretty wrapping): an incident's name in its card header; a Feed post's headline at 16px/22px.
- **Title, instrument** (bold, 15px/20px): each instrument's title; the Feed post's organisation name; the nav tabs (15px, medium, bold when current).
- **Body, card** (regular, 15px/22px, ink-2): what happened in a card, clamped to four lines (five on Feed posts); empty-state sentences.
- **Body** (regular, 14px/20px, ink-2): the one plain sentence under each instrument (max about 42ch), place rows, pill labels.
- **Label** (regular or medium, 13px/18px): "First reported / Updated" lines, trust lines, captions, the action row, Watch.
- **Figure** (monospace, 12px, tabular figures): counts, times, dates, ids; the trust score sets its number at 15px bold ink beside "/100".
- **Tagline** (medium, 11px, uppercase, 0.08em): "The internet's incident log" beneath the wordmark, and nowhere else.

### Named Rules
**The Mono Means Data Rule.** Monospace is for figures, times, dates, counts, scores and identifiers. A word set in mono is a defect.

**The Plain Sentence Rule.** Every instrument has a bold title and one plain sentence beneath saying what it shows; no label sits above a heading.

## Layout

A centred page (max 1240px) with side gutters of 16px on phones, 24px from 640px and 40px from 1024px.

The first page, from 1024px, is two columns centred together: the incident column (up to 680px) on the left and a 340px rail of three widget cards on the right, 48px apart, the rail aligned to the top. Below 1024px the instruments come first as a band (two columns from 768px with the chart spanning both, one column below; never a sideways scroller), 32px above the incidents. Instruments come first in reading order at every width, with a skip link to the incidents.

The incident column: "Latest incidents", then a row with the All / Watching pills at the left and the round search button at the right, then one card per incident, 16px apart, then a centred link to the Feed. Widgets stack 16px apart.

Inside a card, elements sit 12px apart with 16px padding on phones and 20px from 640px; widgets pad 20px. The Feed keeps its own shell (navigation 200px, posts up to 600px, rail 300px from 1024px) with the same cards 12px apart.

Spacing steps run 4, 8, 12, 16, 20, 24, 32, 40, 48px. Touch targets on phones are at least 44px (nav tabs, the header search, action-row controls). Breakpoints: 640px, 768px, 1024px.

### Named Rules
**The Hairline Frame Rule.** A card or widget is held by a 1px Hairline border on the page's own white, never by a fill, a tinted panel or a shadow. Inside a frame, parts are separated by space and hairline rules, not by nested boxes.

## Elevation & Depth

The system is flat. No element carries a drop shadow; depth is conveyed by hairline frames, by the single Bench Grey surface step, and by inversion (the pressed filter pill, the new-events bar and the calendar and globe tooltips are ink-filled with white type). The only overlay is the map dialog, on a 30% black scrim. Event tiles and avatars use a 1px inset hairline, not a shadow.

### Named Rules
**The Flat-Ledger Rule.** No shadows, glows, blur halos, bloom or gradient washes, at rest or on hover. If something must stand forward, invert it to ink.

## Shapes

Three radii, by role. **Frames** (incident cards, Feed posts, widget cards, the empty-state box) take soft 16px corners. **Inner panels and media** (the 16:9 picture or tile, the open Details panel) take 12px, so they sit concentrically inside the frame. **Controls** are pills: filter pills, the round search button, the Watch pill, "Open the map", and the period and flat/standing toggles are fully rounded. Everything else keeps the shadcn base radius of 2px: the new-events bar, chart tooltips, dialogs, inputs and small primitives. The exploited-flaws chart's bars take a 4px top-corner radius at their data end.

Circles appear where the data is round (the globe and its place dots, whose area grows with the count) and as the organisation avatar (40px). Small squares are the system's glyph: trust glyphs (8px), the live square in the header (still, never pulsing), calendar days, key swatches and the place-row marker.

### Named Rules
**The Three Radii Rule.** Frames 16px, what sits inside a frame 12px, controls round. A new corner value is a defect; a 2px corner inside a 16px frame is drift.

## Components

### Incident Card
The log's unit, image-first and quiet.
- **Frame:** paper white, 1px hairline, 16px corners, 16px padding (20px from 640px), parts 12px apart.
- **Header row:** the organisation avatar (40px circle: logo at 18px or bold lettermark on its event-tile ground; a dashed circle when unknown), then the incident's name (Title, linking to its page with an underline that fades in on hover) over "First reported" or "Updated" and the time in mono, and the Watch pill at the right. On phones Watch drops under the name so the name keeps the width.
- **Picture:** a 16:9 publisher photo with its credit, or an event tile of exactly the same size, 12px corners, Bench Grey while loading and fading in over 220ms. Attacker claims always get the tile.
- **Then:** what happened (Body, card; AI summaries labelled), an optional "How / Named by a source" definition list (13px, terms ink-3), the trust line, and the action row.

### Feed Post
The same frame and header row: the organisation in bold with "Live" in red and the category after a middle dot, the time in mono beneath, Watch at the right. Then the publisher's headline (linking out, with a small up-right arrow), the summary, the picture, the trust line and the action row.

### Action Row
Honest signals only: no likes, replies, reposts, followers or views. The outlet count is plain ink-3 text with a newspaper icon (a count, not a control); Details and Share are 13px medium ink-2 with 16px line icons, ink on hover. Details eases open a 12px Bench Grey panel above the row (220ms) with the CVE identifiers, How, Named by a source, category and sources, and a link to the event page. Share uses the system share sheet or copies the link, confirmed by a small tip.

### Pills and Toggles
- **Filter pills (All / Watching):** 36px, 16px side padding, 14px medium ink-2, Bench Grey on hover; pressed is ink-filled with white type.
- **Round search button:** 36px circle, hairline border, 16px search icon in ink-2, ink on hover.
- **Watch pill:** Bench Grey ground, 32px, 12px side padding, eye icon and "Watch", 13px medium ink-2; when watching the text goes ink and the eye's stroke thickens. The width for "Watching" is always reserved so nothing shifts.
- **Outline pills ("Open the map", period 7 / 30 days, calendar flat / standing):** transparent ground, hairline border, ink-3 or ink text; pressed is an ink border and ink text, no fill.

### Widget Cards
Each instrument sits in a frame like the cards (16px corners, hairline, 20px padding): a bold title, one plain sentence, the instrument, its key or caption.
- **Globe:** a dotted world in ink on the canvas, places as solid ink dots whose area tracks the count, fading toward the rim; the top places as hairline rows beneath (the keyboard way in), the unplaced count stated, "Open the map" for the larger dialog. Choosing a place turns the globe to it and circles its dot with a 1.5px ring.
- **Calendar:** 13 weeks of day squares in the count ramp, untracked days outlined, a key in words and a caption saying when tracking began; the chosen day's incidents under a hairline. It can stand up into bars. Pointing at a day shows an inverted ink tip.
- **Exploited-flaws chart:** grey columns, spike months in Attacker Red; while a month is active the others mix toward the surface instead of fading.

### Trust Line
The trust label, its 0-100 score and the sources it counted, never the score alone. In cards: glyph and label (13px medium ink; red only when claimed; struck through when disputed) at the left, the score in mono at the right with the number bold at 15px, sources beneath. Inline elsewhere, as one sentence separated by middle dots.

### Navigation
- **Header:** the wordmark with "The internet's incident log" beneath, and "Incidents", "Feed", "Lookup" as underline tabs (15px medium ink-3; the current tab bold ink with a 2px ink underline that fades in; 44px tall); at the right the ingestion status (a still square, red when live), "How we score", search and the theme switch; a hairline beneath. On phones the tabs take a row of their own.
- **New-events bar:** the one full-width filled button: ink ground, white 13px type, "N new events · Show", hover to ink-2, 2px corners.

## Do's and Don'ts

### Do:
- **Do** hold cards and widgets in 1px Hairline frames with 16px corners on the page's own white.
- **Do** keep to three radii: 16px frames, 12px for pictures and panels inside them, fully round for controls.
- **Do** give every instrument a bold title and one plain sentence saying what it shows.
- **Do** set every figure, time, date, count, score and identifier in monospace with tabular figures, and only those.
- **Do** encode quantity with the one ink ramp (or dot area), and always pair it with a key or a number in words.
- **Do** draw unknowns honestly: untracked days outlined, unplaced incidents counted, unknown organisations as a dashed circle.
- **Do** give every card a picture box of one size (16:9): the publisher's photo with credit, or the event tile.
- **Do** use the motion tokens: 140ms for hover and focus colour, 220ms for state changes, 320ms for arrivals, all on the ease-out curve, and zero them under reduced motion.

### Don't:
- **Don't** use Attacker Red for anything but attacker claims, live state and spike months.
- **Don't** add engagement signals (likes, replies, reposts, followers, views) to any card.
- **Don't** fill a card with a dark slab or a tinted ground, or lift it with a shadow.
- **Don't** add glow, bloom, blur halos, pulsing, radar pings, gradient washes, emoji or decorative sparkle ("no vibecoded signs and such please. no glowing dots.").
- **Don't** put a kicker or eyebrow label above a heading.
- **Don't** ship font files or introduce a second sans or a display face.
- **Don't** use neon, Matrix imagery, hooded figures, shields or threat maps in the site's own graphics; publishers' photos are shown as sent, with credit. Never plot attack origin.
- **Don't** let a publisher's headline lead an incident; name incidents for what happened.
