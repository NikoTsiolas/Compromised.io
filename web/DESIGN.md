---
name: Compromised
description: The internet's incident log. The mark's near-black on white, one quiet grey surface, one teal ramp for counts and one red for attacker claims; posts as large all-picture cards.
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
  heat-0: "#e5e5e2"
  heat-1: "#6fb9b0"
  heat-2: "#3a9389"
  heat-3: "#1d6d65"
  heat-4: "#0e4743"
  heat-untracked: "#f3f3f1"
  card-ground: "#161618"
  glass: "#0c0c0c94"
typography:
  page-title:
    fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "30px"
    fontWeight: 700
    lineHeight: "34px"
    letterSpacing: "-0.02em"
  post-title:
    fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: "25px"
    letterSpacing: "-0.015em"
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
  post: "20px"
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
  post-gap: "48px"
components:
  post-card:
    backgroundColor: "{colors.card-ground}"
    textColor: "{colors.paper-white}"
    typography: "{typography.post-title}"
    rounded: "{rounded.post}"
  post-card-pill:
    backgroundColor: "{colors.glass}"
    textColor: "{colors.paper-white}"
    typography: "{typography.title-instrument}"
    rounded: "{rounded.pill}"
    padding: "6px 16px 6px 6px"
    height: "48px"
  post-card-round:
    backgroundColor: "{colors.glass}"
    textColor: "{colors.paper-white}"
    rounded: "{rounded.pill}"
    size: "44px"
  post-card-round-on:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink}"
  post-card-open:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    size: "56px"
  post-card-read-at:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    padding: "0 18px 0 14px"
    height: "44px"
  corner-action:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper-white}"
    rounded: "{rounded.pill}"
    size: "32px"
  corner-action-pressed:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
  widget-card:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink}"
    typography: "{typography.title-instrument}"
    rounded: "{rounded.frame}"
    padding: "20px"
  calendar-strip:
    textColor: "{colors.ink}"
    typography: "{typography.title}"
  company-race-row:
    textColor: "{colors.ink-2}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    height: "36px"
  company-race-row-on:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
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
  site-footer:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink-2}"
    typography: "{typography.body}"
    padding: "32px 40px 48px"
---

# Design System: Compromised

## Overview

**Creative North Star: "The Instrument Log"**

Compromised reads like a well-kept log with gauges beside it. The owner's mark is monochrome, so its near-black (#111111) is the ink on a white page; one grey surface (#F4F4F3) is the tint for anything held or pressed, teal carries every count and red only attacker claims. Each incident is a post: a large card that is all picture, edge to edge, with its words in dark frosted glass on it, stepping through the reports that covered it; beneath the picture, in the page's own ink, where the incident stands. Posts and the calendar stand on the page unboxed; the instruments sit in hairline frames with soft 16px corners. The first page is the feed (there is no separate Feed since #19); on a desktop it is three columns: a sticky sidebar that sifts on the left, the posts at the centre column's full width, and the widgets on the right. Nothing is set as a front page; no publisher headline names an incident, and incidents are named for what happened.

The masthead is calm: the owner's terminal-C lockup at the left, the destinations centred with the current one underlined, and only what a visitor acts on at the right (a tinted Search pill and the theme switch). It carries no rule, no status and no tagline. The tagline is the first page's title; the sources' status lives in the footer. Colour does work, never decoration: one teal ramp carries every count (the calendar's days, the globe's places, the chart's spike months, the companies' bars), and one red is kept for the things that must stand apart (attacker claims, live state, failing sources). Statuses are told apart in words, never by small coloured squares, and no label is set in monospace capitals. Motion is short, eased on one curve, never loops, and is zeroed under reduced motion. The owner's standing rule governs everything that might decorate: "no vibecoded signs and such please. no glowing dots."

Light is the default for every visitor; dark sits behind the masthead's switch, on near-black #09090B with near-white ink, and flips every token, including the count ramp, whose anchor inverts so more is lighter. The post card is dark in both themes: its ground is the picture.

**Key Characteristics:**
- White page, #111111 ink, Surface #F4F4F3 as the single tint; teal for counts, red for claims; no shadows or slabs on the page.
- The owner's lockup as he drew it (light and dark files, the word outlined in his file); his mark alone below 360px.
- Posts are all-picture cards (3:2 from 640px, 4:5 on phones) with no frame around them; the calendar has no frame; widgets keep 16px hairline frames; 12px for panels; pills and discs for controls.
- Helvetica Neue through the system stack; no shipped font files.
- Monospace only for figures, times, dates, counts, scores and identifiers, in lower case and title case as written.
- One teal ramp for counts; one red for claims, live and failing state.
- Flat and still on the page: no shadows, glows or looping loaders. The only blur and gradient are the post card's frosted glass and legibility shade, on the picture.

## Colors

Decided on 2026-11-28, after the owner's logo turned out to be monochrome (the terminal C in #111111, or white on dark): it prescribes no colour, so each colour here earns its place by a job. White paper, the mark's near-black as ink, one quiet grey surface step, a teal ramp for everything that is a count, and one red kept for attacker claims so a claim never looks like a figure.

### Signal
- **Claim Red** (#D92727, light; #EF5A55, dark): attacker claims and nothing like them. The "Claimed by attackers" trust label, the "Live" word (the footer's status), and a source's "Failing". 4.92:1 on white, 4.59:1 on its soft ground; dark lifts it to #EF5A55 (5.93:1 on the ground).
- **Claim Red Soft** (#FEF5F4; #2A1312 dark): the red's ground, for the sample-data banner and attacker-name chips only.

### Neutral
- **Paper White** (#FFFFFF): the page and every widget and instrument; the text and the open disc on a post card.
- **Surface** (#F4F4F3): the one surface step, for anything held or pressed: the Search pill, the chosen sidebar row and company row, the open Details panel, a pressed corner action, pill hover, popovers.
- **Ink** (#111111, the mark's): headings, incident names, scores, the pressed filter pill, the day chip's border, the theme switch's disc, the corner-action discs, the new-events bar, focus rings.
- **Ink 2** (#3B3B3A): what-happened text, instrument sentences, unpressed pills, company names, "Under investigation" and "On your watch list", footer text.
- **Ink 3** (#61615F): metadata and time lines, captions, quiet nav links, the trust line's sources, empty and error states (5.64:1 on the surface).
- **Hairline** (#E5E5E2): every border and rule: widget frames, the theme switch's edge, outline pills, place rows, the footer's top rule.
- **Hairline Strong** (#111111): a full-ink rule for the rare edge that must read as a stop; the pressed outline toggle's border.
- **Night Ground / Night Surface / Night Ink** (#09090B / #18181B / #F5F5F4): the dark theme's page, tint and ink (the mark's white, softened a step).

### Post Card
- **Card Ground** (#161618): behind a picture while it loads, and the ground for the company's mark when there is no photo. The same in both themes.
- **Glass** (#0C0C0C at 58%, under a 14px blur): the pill, round buttons, credit and menu on the picture. Dark enough that every word on it, all solid white, keeps AA over a white photo (it leaves about #727272 behind the text, 4.8:1 or better); hover deepens it to 72%.
- **Shade**: on a photo only (a card with no photo draws none over its dark ground), a dark gradient, 50% at the top fading to none by 28%, then from none at 38% to 60% at 58% and 86% at the foot, so the foot's words keep AA wherever they start.

### Count Ramp
- **Heat 1 to Heat 4** (#6FB9B0, #3A9389, #1D6D65, #0E4743): one teal hue, light to dark, for 1, 2, 3 and 4-or-more (2.27, 3.67, 6.13 and 10.49:1 on white). In dark it runs #2A5A55 to #A9E3DC, more is lighter. The calendar's days and the companies' bars take the step for their count, always with a key or a line that says so. Heat 3 also colours the globe's place dots and the chart's spike months (6.13:1 on white, 8.51:1 on night ground), so every "more than usual" on the page reads in one colour.
- **Heat 0** (#E5E5E2; #27272B dark): "None", a tracked day with nothing recorded: a grey fill outside the ramp.
- **No Data** (#F3F3F1; #141417 dark, token `--c-heat-untracked`): a day we hold nothing for, before tracking began or still to come in the year: the faintest cell, one quiet treatment for both, outside the ramp.

Event tiles (the ground of the lettermark avatar, and the picture stand-in where a list row still uses one) take one of five near-white grounds (stone, sage, slate, sand, clay), picked by organisation name so one company always looks the same, each with a 1px inner ink hairline at 8%. They are a fixed set, not a palette for new uses.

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
- **Page title** (bold, 30px/34px on phones, 38px/42px from 640px, -0.03em): "The internet's incident log" as the head of the centre column, with one 15px ink-2 line of fact beneath (the count in mono).
- **Post title** (bold, 20px/25px, 24px/30px from 1280px, -0.015em, two lines at most (three on phones), 44ch, white): the showing report's headline at a post card's foot, linking to the report.
- **Headline** (bold, 20px/24px): section titles such as "Latest incidents" or "Incidents on 27 Nov".
- **Title** (bold, 16px/21px, -0.01em): the calendar's "Incidents each day".
- **Title, instrument** (bold, 15px/20px): each widget's title; the incident's name in a post card's pill (white, -0.01em, one line; up to two on phones).
- **Nav** (regular 15px/20px ink-3; medium ink when current): the masthead's destinations; sidebar rows.
- **Body, card** (regular, 15px/22px, ink-2): a post's synopsis, three lines at most within 68ch; empty-state sentences.
- **Body** (regular, 14px/20px, ink-2): the one plain sentence under each instrument, place rows, company names, pill labels, "Read at <publisher>", the footer.
- **Label** (regular or medium, 13px/18px): trust lines, "Under investigation", the How definition list, source rows, a post card's publisher line (white at 90%).
- **Caption** (regular, 12px/16px, ink-3): the calendar's key and tracking caption, the footer's status line, the card pill's second line (kind and "First reported", solid white).
- **Figure** (monospace, 12px, tabular figures; 11px in the key, the card pill and Recently exploited): counts, times, dates, "2 of 4", CVE ids; the trust score sets its number at 15px bold ink beside "/100".

### Named Rules
**The Mono Means Data Rule.** Monospace is for figures, times, dates, counts, scores and identifiers. A word set in mono is a defect, and nothing is set in monospace capitals.

**The Plain Sentence Rule.** Every instrument has a bold title and one plain sentence beneath saying what it shows; no label sits above a heading.

## Layout

A centred page that grows with the window up to 1600px with side gutters of 16px on phones, 24px from 640px and 40px from 1024px.

**Masthead.** From 768px a three-part grid: the brand at the left, the destinations centred, Search and the theme switch at the right; 20px above and below. Below 768px the brand shares a row with a 40px round search link and the switch, and the destinations take a second row (left out on pages whose bottom tab bar already carries them). No rule beneath.

**The shell (the first page; there is no Feed since #19, `/feed` redirects here with its query).** From 1024px three columns 32px apart (40px from 1280px): left 220px (240px from 1280px), centre fluid, right 300px (340px from 1280px), with no rules between them. The posts take the centre column's full width; side columns align to the top, and both hold in view while the posts scroll: a column shorter than the window holds 16px from the top; a taller one scrolls with the page until its bottom meets the window's bottom, then holds (nothing scrolls inside a column, so nothing is clipped).
- *First page:* the centre column opens with the page title ("The internet's incident log", 38px bold, -0.03em) and one plain line of fact beneath it (incidents recorded in the last 30 days), then the new-events slot, the calendar, the heading for what is shown ("Latest incidents", a kind, Research, Trending, a company, a place or a day), a chip for a chosen day, company or place, then the posts and "Show more". Left: the kinds of incident (All, Breaches, Ransomware, Under attack, Update now, Research, Trending; Research and Trending are lists of their own, shown in place), Watching, then Companies hit most and Sources; the address follows it (`?tab=`, `?watching=1`). Right: the globe, the exploited-flaws chart, Recently exploited. Below 1024px one column in reading order: the title, the calendar, the first three posts, the widgets (two by two from 768px), the rest of the posts, then the companies and sources; the kinds and Watching become a pill row under the heading. Never a sideways scroller.

Posts stack 48px apart with no frame; under the picture, parts start 12px below it and sit 8px apart. Widgets stack 16px apart and pad 20px. The calendar sits unframed above the heading.

**Footer.** A hairline above, then the brand, the tagline as a sentence and the sources' status at the left, footer links at the right (stacked on phones), clear of the bottom tab bar where there is one.

Spacing steps run 4, 8, 12, 16, 20, 24, 32, 40, 48px. Touch targets on phones are at least 40 to 44px (nav links, the search link, the post card's round buttons). Breakpoints: 360px (the lockup), 480px (the calendar's year), 640px, 768px, 1024px, 1280px.

### Named Rules
**The No-Box Rule.** A post or the calendar is never boxed (the owner: "im not a fan of the border around each post look", "get rid of the box around the incidents each day section"); the picture, space and the heading do the separating. Widgets keep a 1px Hairline frame, never a fill, a tinted panel or a shadow.

## Elevation & Depth

The page is flat. No element carries a drop shadow; depth is conveyed by hairline frames, by the single Surface step, and by inversion (the pressed filter pill, the theme switch's disc, the corner-action discs, the new-events bar and the calendar and globe tooltips are ink-filled with white type). The one layered object is the post card: its picture is the ground, and the controls on it are dark frosted glass (over a legibility shade when the picture is a photo), never a shadow. The only overlay is the map dialog, on a 30% black scrim. Avatars and event tiles use a 1px inset hairline, not a shadow.

### Named Rules
**The Flat-Ledger Rule.** No shadows, glows, blur halos, bloom or gradient washes on the page, at rest or on hover. If something must stand forward, invert it to ink or hold it in surface. Blur and a gradient exist only on a post card's picture, and only to keep its words legible.

## Shapes

Radii by role. **Frames** (widget cards) take soft 16px corners. **Inner panels** (the open Details panel, the card menu's items) take 12px. **Controls** are pills or discs: nav links, the Search pill, the theme switch, filter pills, the day chip, outline pills, company rows, and every round button on a post card. The shadcn base radius of 2px remains for the new-events bar, chart tooltips, dialogs, inputs and small primitives. The chart's bars take a 4px top-corner radius at their data end; the segmented indicator and the company bars are 4px tall with rounded ends.

The **post card** keeps the Cover player block's 20px corner (and its menu 18px); the corner actions' arc is struck from that 20px corner. It sits outside the three radii below and is recorded as shipped, not as a value for new surfaces.

Circles appear where the data is round (the globe and its place dots, whose area grows with the count), as the organisation avatar (40px; 26px in company rows; small in the card's pill), the theme switch's disc and the round buttons. Squares appear only where the data is a grid: the calendar's days and their key swatches. The owner's mark is drawn as he supplied it.

### Named Rules
**The Three Radii Rule.** Frames 16px, what sits inside a frame 12px, controls round. A new corner value is a defect; the post card's 20px is the one recorded exception.

**The No-Marker Rule.** No small square or dot stands for a status: trust, source health and live state are said in words.

## Components

### Brand Lockup
The owner's horizontal lockup as he drew it (the terminal-C mark and "Compromised", the word outlined), his light-ground file or, in dark, his dark-ground one, 26px tall in a fixed 32px box so the masthead never reflows; his mark alone (26px) below 360px or where compact. Read from `lib/brand.ts`; favicon, .ico, touch and manifest icons are his files, and the first page's social image draws the lockup. To change the logo, replace the files, not the component.

### Masthead
- **Nav links:** Incidents, Lookup, How we score; 40px tall, 12px side padding, 15px ink-3; hover to ink; the current one medium ink with a 2px ink underline 6px above its box's foot (the owner: "instead of the pill around the selected page have it underlined"). Plain links with `aria-current`.
- **Search pill:** 40px Surface pill, 104px wide with a 16px lens and "Search" in 14px medium ink; opening it widens it to 288px on a 320ms overshoot curve and reveals the field. Phones get a 40px round Surface link instead.
- **Theme switch:** 72 by 40px, hairline edge on the page white, a 32px ink disc that slides between sun and moon (14px icons).

### Calendar Strip
The first page's lead instrument, with no frame (the owner: "get rid of the box"): "Incidents each day" (Title) with the flat/standing outline toggle at the right, one sentence ("Darker is busier. Choose a day to see only its incidents."), then the calendar year, January to December, as 53 week columns of seven days, the squares sized from the centre column's width so the grid ends flush with the posts, month names beneath, a key on one line (No data, None, 1, 2, 3, 4+) and a caption stating when tracking began. Its height is reserved in CSS so drawing it never shifts the page. Below a 480px column (phones, and the centre column at 1024px) it shows the recent weeks that fit at a choosable size, ending this week, never a sideways scroller. Days still to come and days before tracking are empty cells. Only a day with incidents can be chosen: it filters the posts and shows a day chip (36px pill, ink border, 14px medium ink, a close mark) under the heading; choosing it again, or the chip, shows every day. Empty and quiet days show their date and "Not tracked yet", "Still to come" or "No incidents recorded" in the inverted ink tip and nothing more. Standing, the bars rise for the tracked weeks only (from the first tracked week to today), because 53 weeks of bars in a strip this thin would be a sliver; the strip keeps its height.

### Post Card
Every incident, on the first page, in search and lookup results and at the head of its own page, is one card adapted from Bencho's Cover player (#19): all picture, edge to edge, at the centre column's width, 3:2 from 640px and 4:5 on phones, 20px corners, no frame.
- **Picture:** the showing report's own photo, fading in over the Card Ground once loaded, with "Image: <publisher>" in an 11px glass pill at the top right; with no photo, the company's mark (22% of the width) or its lettermark (64 to 140px bold) in near-white on the Card Ground. An attacker claim never shows a photo.
- **Top:** at the left a 48px glass pill: the company's round mark, the incident's name (Title, instrument; linking to its page; one line, two on phones) over its kind (solid white) and "First reported" with the time in mono. At the right, 44px glass discs: **Watch** (eye; watching turns the disc white and the eye ink with a heavier stroke, so it reads without colour) and **Share** (system share sheet, or copies the link and says so in a small tip). Below 1024px or without hover, a third "more" disc opens the corner actions as a glass menu (200px, 14px items).
- **Foot:** the showing report's headline (Post title, linking out; two lines, three on phones), then its publisher and date at the left ("Attacker claim, via" first when it is one) and "n of m" in mono at the right; a segmented indicator (one 4px segment per report, the showing one white, the rest white at 32%), a place, not a scrubber; then back and next (44px glass discs) either side of a 56px white disc with an ink arrow that opens the report at its publisher. One report: no indicator, no back or next, and the open disc becomes a 44px white pill saying "Read at <publisher>". Arrow keys and a sideways swipe step too; a polite live region names the report.
- **Beneath the picture,** in the page's ink so it reads whatever the photo: the trust line, "Under investigation" and "On your watch list" (13px ink-2) when they apply, the showing report's synopsis (Body, card; AI summaries labelled), the action line, and How / Named by a source as a 13px definition list (terms ink-3). Details opens a 12px Surface panel with the CVE identifiers and sources and a link to the event page.
- **Motion:** stepping is a 220ms crossfade of the picture and headline; a new post's first headline fades in word by word. Nothing advances on its own, nothing drifts, pops or blooms, and there is no shader. Under reduced motion it simply changes.

### Corner Actions
What is not already on the card's face folds into the post's top-right corner (Bencho's Action node, MIT): **Details** (the technical facts, in place), **Show only <company>** (narrows the log in place; elsewhere a link to `/?company=`) and **Copy link** (the incident's page). Watch and Share are on the face, the incident's page is its name and each report is the centre button, so none is repeated. From 1024px on a pointer that hovers, hovering the post or moving keyboard focus into it brings 32px ink discs with white 15px line icons out of the corner on the block's springs (bounce 20), one after another about 50ms apart, folding back in reverse. They ride the card's top edge to the left of the corner, 6px above the picture, 40px apart: inside the centre column, clear of Watch and Share. An invisible pad bridges the air so they can be reached. Folded, they sit behind the card and out of the tab order. On touch and narrow screens the post's "more" disc opens the same actions as a glass menu (focus moves into it; Escape or a tap elsewhere closes it). Under reduced motion they appear at once. A hover grows a disc by a tenth; nothing else changes.

### Pills and Toggles
- **Sidebar rows:** at least 40px, round, 15px ink-2; the chosen one Surface with medium ink.
- **Filter pills (the row below 1024px):** 36px, 16px side padding, 14px medium ink-2, Surface on hover; pressed is ink-filled with white type.
- **Watch pill (Lookup):** Surface ground, 32px, 12px side padding, eye icon and "Watch", 13px medium ink-2; when watching the text goes ink and the eye's stroke thickens. The width for "Watching" is always reserved.
- **Outline pills ("Open the map", period 7 / 30 / 90 days, calendar flat / standing):** transparent ground, hairline border, ink-3; pressed is an ink border and ink, no fill.

### Companies Hit Most
In the first page's sidebar, unframed (Bencho's Race bars): a 7 / 30 / 90 days switch of 28px outline pills (12px), then up to six ranked rows, each a 36px round button: the company's 26px round mark (the site's one company mark: logo, else lettermark on its tile ground), the name (14px ink-2, truncated) over a 4px bar, and the count in mono at the right. The bar's length is the number of distinct incidents that named the company in the period, against the highest count in any period; its colour is the calendar's teal step for that count (1, 2, 3, 4+), and one line under the heading says so. Rows keep their place in the DOM and slide to their new rank when the period changes (320ms ease-out, no bounce, none under reduced motion). Pressed, a row sifts the posts to that company and holds the Surface tint with medium ink.

### Widget Cards
Each instrument sits in a 16px hairline frame with 20px padding: a bold title, one plain sentence, the instrument, its key or caption.
- **Sources (first page's sidebar):** each source's name in ink; its state in words beneath ("Checked 18:22", "Late, last checked …", "Not checked yet" in ink-3, "Failing" in red). No square.
- **Globe:** a dotted world in ink, places as solid dots in Heat 3 whose area tracks the count. The compact globe chooses in place: its turn and lean hold while the pointer is over it or the keyboard is in its place list, a press lands within 18px of a dot's edge, and choosing a dot (or one of the top places listed beneath it) turns the globe there, tags its name and count and narrows the posts to that place, with a chip to clear it. "Open the map" opens the larger dialog, whose list of a place's incidents is grouped by name with a count ("4 of them"), newest first, six then "Show all", scrolling inside the panel.
- **Exploited-flaws chart:** grey columns, spike months in Heat 3 with their value above; while a month is active the others mix toward the surface instead of fading.
- **Recently exploited:** hairline-divided rows, the product in 13px bold ink, its CVE id and date in 11px mono ink-3.

### Trust Line
The trust label, its 0-100 score and the sources it counted, never the score alone. Under a post: the label (13px medium ink; red only when claimed; ink-2 when investigating; struck through when disputed) at the left, the score in mono at the right with the number bold at 15px, "Sources:" and their names beneath. Inline elsewhere as one sentence separated by middle dots. No glyph.

### Event Page
The incident's own page (#19): the post card at its head, 880px wide, with the incident's name as the page's h1 (not a link) and every report to step through; only the standing beneath the picture. Then a record, not an article: rows split by hairlines, each with its name (15px bold ink) in a 180px column at the left (above it on phones): What happened (17px/27px ink, AI summaries labelled), What to do (only when a source states it), Timeline (every report in publication order, its time and publisher in mono ink-3, its headline linking out), How it happened, and Technical details last. Its title and share metadata are the incident's name.

### Site Footer
A hairline above; the brand lockup, the tagline as a 14px ink-2 sentence and the sources' status (12px: the state in words, red and medium when live, then "Sources checked" and the time in mono) at the left; How we score, Lookup and Search as 14px ink-2 links at the right, underlined on hover.

### New-Events Bar
The one full-width filled button: ink ground, white 13px type, "N new events · Show", hover to ink-2, 2px corners.

## Do's and Don'ts

### Do:
- **Do** use the palette tokens: white page, the mark's #111111 as ink, Surface #F4F4F3 for every held or pressed tint, #09090B as the dark ground.
- **Do** show every incident as the Post Card: all picture, 3:2 (4:5 on phones), its words in 58% dark glass, its standing beneath the picture in the page's ink.
- **Do** let posts and the calendar stand on the page unboxed; hold only widgets in 1px Hairline frames with 16px corners.
- **Do** keep to the radii: 16px frames, 12px for panels inside them, fully round for controls; the post card's 20px stays the card's own.
- **Do** keep the masthead to the brand, the centred destinations and the actions a visitor takes (Search, theme); put status in the footer.
- **Do** give every instrument a bold title and one plain sentence saying what it shows.
- **Do** set every figure, time, date, count, score and identifier in monospace with tabular figures, and only those.
- **Do** encode counts with the teal ramp and always pair it with a key or a line that names what the steps mean.
- **Do** draw unknowns honestly: days with no data as the faintest empty cell, unplaced incidents counted, a missing photo as the company's mark on the card ground.
- **Do** use the motion tokens: 140ms for hover and focus colour, 220ms for state changes and crossfades, 320ms for arrivals, on the ease-out curve (the corner actions alone ride springs), and zero them under reduced motion.

### Don't:
- **Don't** use Claim Red for anything but attacker claims, live state and failing sources.
- **Don't** show a photo for an attacker claim; a tracker's images are leak-site screenshots.
- **Don't** mark a status with a small square or dot; say it in words.
- **Don't** set labels in monospace or in uppercase.
- **Don't** let anything loop or advance on its own: skeletons hold still, a post steps only when asked, and the content's arrival is the only motion.
- **Don't** put a rule, status line or tagline in the masthead.
- **Don't** add engagement signals (likes, replies, reposts, followers, views, outlet tallies as controls) to any post.
- **Don't** frame a post, fill one with a tinted ground, or lift anything on the page with a shadow.
- **Don't** add glow, bloom, blur halos, pulsing, radar pings, drift, pops, shaders, gradient washes, emoji or decorative sparkle ("no vibecoded signs and such please. no glowing dots."); the card's glass and shade are for legibility only.
- **Don't** put a kicker or eyebrow label above a heading.
- **Don't** ship font files or introduce a second sans or a display face.
- **Don't** redraw, recolour or crop the owner's mark.
- **Don't** use neon, Matrix imagery, hooded figures, shields or threat maps in the site's own graphics; publishers' photos are shown as sent, with credit. Never plot attack origin.
- **Don't** let a publisher's headline name an incident; the incident's name is what happened, and a headline is only the showing report's title.
