---
name: Compromised
description: The internet's incident log. The mark's near-black on white, quiet grey surfaces, one teal ramp for counts and one red for attacker claims.
colors:
  claim-red: "#d92727"
  claim-red-soft: "#fef5f4"
  paper-white: "#ffffff"
  surface: "#f4f4f3"
  ink: "#111111"
  ink-2: "#3b3b3a"
  ink-3: "#61615f"
  hairline: "#e5e5e2"
  hairline-strong: "#111111"
  focus: "#111111"
  night-ground: "#09090b"
  night-surface: "#18181b"
  night-ink: "#f5f5f4"
  claim-red-night: "#ef5a55"
  heat-0: "#eeeeec"
  heat-1: "#6fb9b0"
  heat-2: "#3a9389"
  heat-3: "#1d6d65"
  heat-4: "#0e4743"
  heat-untracked: "#cfcfcb"
typography:
  page-title:
    fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "30px"
    fontWeight: 700
    lineHeight: "34px"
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
  nav:
    fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "15px"
    fontWeight: 400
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
  caption:
    fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: "16px"
  figure:
    fontFamily: "ui-monospace, SF Mono, SFMono-Regular, Menlo, Consolas, Liberation Mono, monospace"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: "16px"
    fontFeature: "tnum"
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
  column-gap: "32px"
  xxl: "40px"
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
  calendar-strip:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink}"
    typography: "{typography.title}"
    rounded: "{rounded.frame}"
    padding: "20px"
  media-frame:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.inner}"
  details-panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.inner}"
    padding: "4px 16px 12px"
  avatar:
    rounded: "{rounded.pill}"
    size: "40px"
  brand-lockup:
    height: "26px"
  nav-link:
    textColor: "{colors.ink-3}"
    typography: "{typography.nav}"
    rounded: "{rounded.pill}"
    padding: "0 12px"
    height: "40px"
  nav-link-current:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
  search-pill:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    height: "40px"
    width: "104px"
  theme-switch:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink-3}"
    rounded: "{rounded.pill}"
    height: "40px"
    width: "72px"
  filter-pill:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "36px"
  filter-pill-hover:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
  filter-pill-pressed:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper-white}"
  day-chip:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    padding: "0 14px"
    height: "36px"
  watch-pill:
    backgroundColor: "{colors.surface}"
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
  new-events-bar:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper-white}"
    typography: "{typography.label}"
    rounded: "{rounded.hairline}"
    height: "36px"
  new-events-bar-hover:
    backgroundColor: "{colors.ink-2}"
  trust-line:
    textColor: "{colors.ink-3}"
    typography: "{typography.label}"
  trust-line-claimed:
    textColor: "{colors.claim-red}"
  action-row-item:
    textColor: "{colors.ink-2}"
    typography: "{typography.label}"
  site-footer:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink-2}"
    typography: "{typography.body}"
    padding: "32px 40px 48px"
---

# Design System: Compromised

## Overview

**Creative North Star: "The Instrument Log"**

Compromised reads like a well-kept log with gauges beside it. The mark's near-black (#111111) sits on a white page, one grey surface (#F4F4F3) is the tint for anything held or pressed, teal carries every count and red only attacker claims, incidents stand on the page unboxed, set apart by space and their pictures, and the right column's instruments sit in hairline frames with soft 16px corners. The first page is three columns on a desktop: a sticky sidebar that sifts (kinds of incident, Watching, the companies hit most, the sources) on the left, a thin calendar strip above large picture-first incident cards in the centre, and the globe, the exploited-flaws chart and the newest exploited flaws on the right. Nothing is set as a front page; no publisher headline leads, and incidents are named for what happened.

The masthead is calm: the owner's terminal-C lockup at the left, the destinations centred with the current one held in a surface pill, and only what a visitor acts on at the right (a tinted Search pill and the theme switch). It carries no rule, no status and no tagline. The tagline is the first page's title; the sources' status lives in the footer. Colour does work, never decoration: one teal ramp carries every count (the calendar's days, the globe's places, the chart's spike months), and one red is kept for the things that must stand apart (attacker claims, live state, failing sources). Statuses are told apart in words, never by small coloured squares, and no label is set in monospace capitals. Motion is short, eased on one curve, never loops, and is zeroed under reduced motion. The owner's standing rule governs everything that might decorate: "no vibecoded signs and such please. no glowing dots."

Light is the default for every visitor; dark sits behind the masthead's switch, on near-black #09090B with near-white ink, and flips every token, including the count ramp, whose anchor inverts so more is lighter.

**Key Characteristics:**
- White page, #111111 ink, Surface #F4F4F3 as the single tint; teal for counts, red for claims; no shadows or slabs.
- The owner's lockup (light and dark variants, as supplied), the word outlined in his file.
- Posts and the calendar stand on the page with no frame, set apart by space and the picture; widgets keep 16px hairline frames; 12px corners for pictures and panels; pills for controls.
- Helvetica Neue through the system stack; no shipped font files.
- Monospace only for figures, times, dates, counts, scores and identifiers, in lower case and title case as written.
- One teal ramp for daily counts; one red for claims, live and failing state, and spike months.
- Flat and still: no shadows, glows, gradients, pulsing or looping loaders.

## Colors

Decided on 2026-11-28, after the owner's logo turned out to be monochrome (the terminal C in #111111, or white on dark): it prescribes no colour, so each colour here earns its place by a job. White paper, the mark's near-black as ink, one quiet grey surface step, a teal ramp for everything that is a count, and one red kept for attacker claims so a claim never looks like a figure. The surface and the stronger red of an earlier pack were dropped with that pack.

### Signal
- **Claim Red** (#D92727, light; #EF5A55, dark): attacker claims and nothing like them. The "Claimed by attackers" trust label, the "Live" word on Feed posts and in the footer's status, and a source's "Failing". 4.92:1 on white, 4.59:1 on its soft ground; dark lifts it to #EF5A55 (5.93:1 on the ground).
- **Claim Red Soft** (#FEF5F4; #2A1312 dark): the red's ground, for the sample-data banner and attacker-name chips only.

### Neutral
- **Paper White** (#FFFFFF): the page and every card, widget and instrument.
- **Surface** (#F4F4F3): the one surface step, for anything held or pressed: the current nav link's pill, the Search pill, the Watch pill, the chosen sidebar row, the open Details panel, the picture frame before an image loads, pill hover, popovers.
- **Ink** (#111111, the mark's): headings, incident names, scores, the pressed filter pill, the day chip's border, the theme switch's disc, the new-events bar, focus rings.
- **Ink 2** (#3B3B3A): what-happened text, instrument sentences, unpressed pills, action-row controls, footer text.
- **Ink 3** (#61615F): metadata and time lines, captions, the outlet count, quiet nav links, empty and error states (5.64:1 on the surface).
- **Hairline** (#E5E5E2): every border and rule: widget frames, the theme switch's edge, place rows, the footer's top rule.
- **Hairline Strong** (#111111): a full-ink rule for the rare edge that must read as a stop; the pressed outline toggle's border.
- **Night Ground / Night Surface / Night Ink** (#09090B / #18181B / #F5F5F4): the dark theme's page, tint and ink (the mark's white, softened a step).

### Count Ramp
- **Heat 1 to Heat 4** (#6FB9B0, #3A9389, #1D6D65, #0E4743): one teal hue, light to dark, for 1, 2, 3 and 4-or-more incidents on a day (2.27, 3.67, 6.13 and 10.49:1 on white). In dark it runs #2A5A55 to #A9E3DC, more is lighter. Always shown with a key that names every step. Heat 3 also colours the globe's place dots and the chart's spike months (6.13:1 on white, 8.51:1 on night ground), so every "more than usual" on the page reads in one colour.
- **Heat 0** (#E5E5E2; #27272B dark): "None", a tracked day with nothing recorded: a grey fill outside the ramp.
- **No Data** (#F3F3F1; #141417 dark, token `--c-heat-untracked`): a day we hold nothing for, before tracking began or still to come in the year: the faintest cell, one quiet treatment for both, outside the ramp.

Event tiles (the picture stand-in, and the ground of the lettermark avatar) take one of five near-white grounds (stone, sage, slate, sand, clay), picked by organisation name so one company always looks the same, each with a 1px inner ink hairline at 8%. They are a fixed set, not a palette for new uses.

### Named Rules
**The One Red Rule.** Claim Red marks attacker claims, live state and failing sources, and nothing else; never a count, a spike or a decoration. If a red element is not one of those, it is wrong.

**The Words-Not-Hue Rule.** Trust statuses and source states differ by wording, never by colour or a glyph; only "claimed" and "Failing" turn red.

**The Honest Empty Rule.** A day with no data is the faintest empty cell, "None" a firmer grey, and a count a teal step: absence of data, a count of zero and a count never look alike, and the caption always says when tracking began. Only a day with incidents can be chosen.

**The Teal Counts Rule.** The teal ramp is for counts (the calendar's days, the globe's places, the chart's spike months, the companies' bars) and nothing else; it never marks a status.

## Typography

**Display Font:** Helvetica Neue (with Helvetica, Arial, sans-serif)
**Body Font:** Helvetica Neue (same stack; there is one sans)
**Label/Mono Font:** ui-monospace (with SF Mono, Menlo, Consolas, Liberation Mono)

**Character:** One Swiss sans in bold, medium and regular does all the talking; the monospace is a tabular instrument face that appears only where a value is read as data.

### Hierarchy
- **Wordmark:** none set in type; the owner's lockup carries the word, outlined in his file.
- **Page title** (bold, 26px/30px on phones, 30px/34px from 640px, -0.02em): the tagline "The internet's incident log" as the first page's h1.
- **Headline** (bold, 20px/24px): section titles such as "Latest incidents" or "Incidents on 27 Nov".
- **Title** (bold, 16px/21px, -0.01em, pretty wrapping): an incident's name in its card header; the calendar strip's "Incidents each day"; a Feed post's headline at 16px/22px.
- **Title, instrument** (bold, 15px/20px): each widget's title; the Feed post's organisation name.
- **Nav** (regular 15px/20px ink-3; medium ink when current): the masthead's destinations.
- **Body, card** (regular, 15px/22px, ink-2): what happened in a card, clamped to four lines (five on Feed posts); empty-state sentences.
- **Body** (regular, 14px/20px, ink-2): the one plain sentence under each instrument, place rows, pill labels, the Search pill, the footer.
- **Label** (regular or medium, 13px/18px): "First reported / Updated" lines, trust lines, source rows, the action row, Watch.
- **Caption** (regular, 12px/16px, ink-3): the calendar's key and tracking caption, the footer's status line.
- **Figure** (monospace, 12px, tabular figures; 11px in the key and Recently exploited): counts, times, dates, CVE ids; the trust score sets its number at 15px bold ink beside "/100".

### Named Rules
**The Mono Means Data Rule.** Monospace is for figures, times, dates, counts, scores and identifiers. A word set in mono is a defect, and nothing is set in monospace capitals.

**The Plain Sentence Rule.** Every instrument has a bold title and one plain sentence beneath saying what it shows; no label sits above a heading.

## Layout

A centred page that grows with the window up to 1600px with side gutters of 16px on phones, 24px from 640px and 40px from 1024px.

**Masthead.** From 768px a three-part grid: the brand at the left, the destinations centred, Search and the theme switch at the right; 20px above and below. Below 768px the brand shares a row with a 40px round search link and the switch, and the destinations take a second row (left out on pages whose bottom tab bar already carries them). No rule beneath.

**First page.** The page title, the new-events slot, then from 1024px three columns 32px apart (40px from 1280px): left 220px (240px from 1280px), centre fluid, right 300px (340px from 1280px). Left, sticky while the cards scroll: the kinds of incident (All, Breaches, Ransomware, Under attack, Update now), Watching, Research and Trending as links into the Feed, then Companies hit most (choosing one narrows the cards to it) and Sources. Centre: the calendar strip, then the heading for what is shown ("Latest incidents", a kind, a company or a day), a chip for a chosen day or company, then the cards. Right: the globe, the chart, Recently exploited. Side columns align to the top. Below 1024px one column in reading order: the calendar, the first three cards, the right column's widgets (two by two from 768px), the rest of the cards, then the companies and sources. Below 1024px the kinds and Watching are one horizontal pill row under the heading. Never a sideways scroller.

Posts stack 48px apart with no frame; inside a post, parts sit 12px apart. Widgets stack 16px apart and pad 20px. The calendar sits unframed, 32px above "Latest incidents".

**Footer.** A hairline above, then the brand, the tagline as a sentence and the sources' status at the left, footer links at the right (stacked on phones), clear of the bottom tab bar where there is one.

Spacing steps run 4, 8, 12, 16, 20, 24, 32, 40px. Touch targets on phones are at least 40 to 44px (nav links, the search link, action-row controls). Breakpoints: 640px, 768px, 1024px, 1280px.

### Named Rules
**The No-Box Rule.** A post or the calendar is never boxed (the owner: "im not a fan of the border around each post look", "get rid of the box around the incidents each day section"); space, the heading and the picture do the separating. Widgets in the right column keep a 1px Hairline frame, never a fill, a tinted panel or a shadow.

## Elevation & Depth

The system is flat. No element carries a drop shadow; depth is conveyed by hairline frames, by the single Surface step, and by inversion (the pressed filter pill, the theme switch's disc, the new-events bar and the calendar and globe tooltips are ink-filled with white type). The only overlay is the map dialog, on a 30% black scrim. Event tiles and avatars use a 1px inset hairline, not a shadow.

### Named Rules
**The Flat-Ledger Rule.** No shadows, glows, blur halos, bloom or gradient washes, at rest or on hover. If something must stand forward, invert it to ink or hold it in surface.

## Shapes

Three radii, by role. **Frames** (widget cards) take soft 16px corners. **Inner panels and media** (the 16:9 picture or tile, the open Details panel) take 12px, so they sit concentrically inside the frame. **Controls** are pills: nav links, the Search pill, the theme switch, filter pills, the day chip, the Watch pill, "Open the map" and the calendar's flat/standing toggle. The shadcn base radius of 2px remains for the new-events bar, chart tooltips, dialogs, inputs and small primitives. The chart's bars take a 4px top-corner radius at their data end.

Circles appear where the data is round (the globe and its place dots, whose area grows with the count), as the organisation avatar (40px) and the theme switch's disc. Squares appear only where the data is a grid: the calendar's days and their key swatches. The owner's mark is drawn as he supplied it.

### Named Rules
**The Three Radii Rule.** Frames 16px, what sits inside a frame 12px, controls round. A new corner value is a defect.

**The No-Marker Rule.** No small square or dot stands for a status: trust, source health and live state are said in words.

## Components

### Brand Lockup
The owner's horizontal lockup as he drew it (the terminal-C mark and "Compromised", the word outlined), his light-ground file or, in dark, his dark-ground one, 26px tall in a fixed 32px box so the masthead never reflows; his mark alone below 360px. Read from `lib/brand.ts`; favicon, .ico, touch and manifest icons are his files, and the first page's social image draws the lockup. To change the logo, replace the files, not the component.

### Masthead
- **Nav links:** 40px pills, 12px side padding, 15px ink-3; hover to ink; current is medium ink on Surface. Plain links with `aria-current`.
- **Search pill:** 40px Surface pill, 104px wide with a 16px lens and "Search" in 14px medium ink; opening it widens it to 288px on a 320ms overshoot curve and reveals the field. Phones get a 40px round Surface link instead.
- **Theme switch:** 72 by 40px, hairline edge on the page white, a 32px ink disc that slides between sun and moon (14px icons).

### Calendar Strip
The first page's lead instrument, with no frame (the owner: "get rid of the box"): "Incidents each day" (Title) with the flat/standing outline toggle at the right, one sentence ("Darker is busier. Choose a day to see only its incidents."), then the calendar year, January to December, as 53 week columns of seven days, the squares sized from the centre column's width so the grid ends flush with the cards (about 8px squares at 1280px, 13px at 1920px), month names beneath, a key on one line (No data, None, 1, 2, 3, 4+) and a caption stating when tracking began. Below a 480px column (phones, and the centre column at 1024px) it shows the recent weeks that fit at a choosable size, ending this week, never a sideways scroller. Only a day with incidents can be chosen: it filters the cards and shows a day chip (36px pill, ink border, 14px medium ink, a close mark) under the heading; choosing it again, or the chip, shows every day. Empty and quiet days show their date and "Not tracked yet", "Still to come" or "No incidents recorded" in the inverted ink tip and nothing more. Standing, the bars rise for the tracked weeks only, because 53 weeks of bars in a strip this thin would be a sliver; the strip keeps its height.

### Incident Card
The log's unit, image-first and quiet.
- **Frame:** none. Paper white like the page; parts 12px apart; posts 48px apart.
- **Header row:** the organisation avatar (40px circle: logo at 18px or bold lettermark on its event-tile ground; a dashed circle when unknown), then the incident's name (Title, linking to its page with an underline that fades in on hover) over "First reported" or "Updated" and the time in mono, and the Watch pill at the right. On phones Watch drops under the name.
- **Picture:** a 16:9 publisher photo with its credit, or an event tile of the same size, 12px corners, Surface while loading and fading in over 220ms. Attacker claims always get the tile.
- **Then:** what happened (Body, card; AI summaries labelled), an optional "How / Named by a source" definition list (13px, terms ink-3), the trust line, and the action row.

### Feed Post
No frame; the same header row, Watch at the right. Then the publisher's headline, with the organisation in bold, "Live" in red and the category on a meta line beneath it (never above) (linking out, with a small up-right arrow), the summary, the picture, the trust line and the action row.

### Action Row
Honest signals only: no likes, replies, reposts, followers or views. The outlet count is plain ink-3 text (a count, not a control); Details and Share are 13px medium ink-2 with 16px line icons, ink on hover. Details eases open a 12px Surface panel (220ms) with the CVE identifiers, How, Named by a source, category and sources, and a link to the event page. Share uses the system share sheet or copies the link.

### Pills and Toggles
- **Sidebar rows:** 40px, round, 15px ink-2; the chosen one Surface with medium ink. Companies show their count in mono at the right.
- **Filter pills (the row below 1024px):** 36px, 16px side padding, 14px medium ink-2, Surface on hover; pressed is ink-filled with white type.
- **Watch pill:** Surface ground, 32px, 12px side padding, eye icon and "Watch", 13px medium ink-2; when watching the text goes ink and the eye's stroke thickens. The width for "Watching" is always reserved.
- **Outline pills ("Open the map", period 7 / 30 days, calendar flat / standing):** transparent ground, hairline border, ink-3 or ink; pressed is an ink border and ink, no fill.

### Widget Cards
Each instrument sits in a 16px hairline frame with 20px padding: a bold title, one plain sentence, the instrument, its key or caption.
- **Companies hit most (sidebar, Race bars):** a 7 / 30 / 90 days outline-pill switch, then up to six ranked rows: the company's 26px round mark (the site's one company mark: logo, else lettermark on its tile ground), the name (14px ink-2, truncated) over a 4px bar, and the count in mono at the right. The bar's length is the number of distinct incidents that named the company in the period, against the highest count in any period; its colour is the calendar's teal step for that count (1, 2, 3, 4+), so more reads deeper; one line under the heading says so. Rows keep their place in the page and slide to their new rank when the period changes (320ms ease-out, none under reduced motion). A row is a button: pressed, it sifts the incidents to that company and holds the Surface tint.
- **Sources:** each source's name in ink; its state in words beneath ("Checked 18:22", "Late, last checked …", "Not checked yet" in ink-3, "Failing" in red). No square.
- **Globe:** a dotted world in ink, places as solid dots in the ramp's third step (Heat 3) whose area tracks the count; the top places as hairline rows beneath, the chosen one marked with a check, the unplaced count stated, "Open the map" for the larger dialog. Choosing a place turns the globe to it and circles its dot.
- **Exploited-flaws chart:** grey columns, spike months in Heat 3; while a month is active the others mix toward the surface instead of fading.
- **Recently exploited:** hairline-divided rows, the product in 13px bold ink, its CVE id and date in 11px mono ink-3.

### Trust Line
The trust label, its 0-100 score and the sources it counted, never the score alone. In cards: the label (13px medium ink; red only when claimed; ink-2 when investigating; struck through when disputed) at the left, the score in mono at the right with the number bold at 15px, sources beneath. Inline elsewhere as one sentence separated by middle dots. No glyph.

### Site Footer
A hairline above; the brand lockup, the tagline as a 14px ink-2 sentence and the sources' status (12px: the state in words, red and medium when live, then "Sources checked" and the time in mono) at the left; How we score, Feed, Lookup and Search as 14px ink-2 links at the right, underlined on hover.

### New-Events Bar
The one full-width filled button: ink ground, white 13px type, "N new events · Show", hover to ink-2, 2px corners.

## Do's and Don'ts

### Do:
- **Do** use the palette tokens: white page, the mark's #111111 as ink, Surface #F4F4F3 for every held or pressed tint, #09090B as the dark ground.
- **Do** let posts and the calendar stand on the page unboxed; hold only widgets in 1px Hairline frames with 16px corners.
- **Do** keep to three radii: 16px frames, 12px for pictures and panels inside them, fully round for controls.
- **Do** keep the masthead to the brand, the centred destinations and the actions a visitor takes (Search, theme); put status in the footer.
- **Do** give every instrument a bold title and one plain sentence saying what it shows.
- **Do** set every figure, time, date, count, score and identifier in monospace with tabular figures, and only those.
- **Do** encode daily counts with the teal ramp and always pair it with a key that names each step.
- **Do** draw unknowns honestly: days with no data as the faintest empty cell, unplaced incidents counted, unknown organisations as a dashed circle.
- **Do** give every card a picture box of one size (16:9): the publisher's photo with credit, or the event tile.
- **Do** use the motion tokens: 140ms for hover and focus colour, 220ms for state changes, 320ms for arrivals, on the ease-out curve, and zero them under reduced motion.

### Don't:
- **Don't** use Claim Red for anything but attacker claims, live state and failing sources.
- **Don't** mark a status with a small square or dot; say it in words.
- **Don't** set labels in monospace or in uppercase.
- **Don't** let a loader loop: skeletons hold still and the content's arrival is the only motion.
- **Don't** put a rule, status line or tagline in the masthead.
- **Don't** add engagement signals (likes, replies, reposts, followers, views) to any card.
- **Don't** fill a card with a dark slab or a tinted ground, or lift it with a shadow.
- **Don't** add glow, bloom, blur halos, pulsing, radar pings, gradient washes, emoji or decorative sparkle ("no vibecoded signs and such please. no glowing dots.").
- **Don't** put a kicker or eyebrow label above a heading.
- **Don't** ship font files or introduce a second sans or a display face.
- **Don't** redraw, recolour or crop the owner's mark.
- **Don't** use neon, Matrix imagery, hooded figures, shields or threat maps in the site's own graphics; publishers' photos are shown as sent, with credit. Never plot attack origin.
- **Don't** let a publisher's headline lead an incident; name incidents for what happened.
