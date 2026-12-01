---
name: Compromised
description: The internet's incident log. The mark's near-black on white, one quiet grey surface, one teal ramp for counts and one red for attacker claims; each post reads as words first, then its picture.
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
typography:
  page-title:
    fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "30px"
    fontWeight: 700
    lineHeight: "34px"
    letterSpacing: "-0.03em"
  post-title:
    fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: "28px"
    letterSpacing: "-0.015em"
  headline:
    fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: "28px"
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "16px"
    fontWeight: 700
    lineHeight: "22px"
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
  picture: "16px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  gutter: "16px"
  lg: "24px"
  column-gap: "32px"
  xxl: "40px"
  column-gap-wide: "48px"
  post-gap: "56px"
components:
  post-card:
    textColor: "{colors.ink}"
    typography: "{typography.post-title}"
  post-meta:
    textColor: "{colors.ink-3}"
    typography: "{typography.label}"
  post-sentence:
    textColor: "{colors.ink-2}"
    typography: "{typography.body-card}"
  post-evidence:
    textColor: "{colors.ink-2}"
    typography: "{typography.body}"
  post-evidence-claimed:
    textColor: "{colors.claim-red}"
  post-picture:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.picture}"
  post-caption:
    textColor: "{colors.ink-3}"
    typography: "{typography.caption}"
    height: "32px"
  post-action:
    textColor: "{colors.ink-2}"
    typography: "{typography.label}"
    height: "32px"
  post-action-on:
    textColor: "{colors.ink}"
  post-menu:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.inner}"
    padding: "6px"
    width: "200px"
  corner-action:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper-white}"
    rounded: "{rounded.pill}"
    size: "32px"
  corner-action-pressed:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
  choice:
    textColor: "{colors.ink-2}"
    typography: "{typography.nav}"
    height: "32px"
  choice-on:
    textColor: "{colors.ink}"
  command:
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "36px"
  overview-block:
    textColor: "{colors.ink}"
    typography: "{typography.title-instrument}"
    padding: "24px 0"
  calendar-strip:
    textColor: "{colors.ink}"
    typography: "{typography.title-instrument}"
  company-race-row:
    textColor: "{colors.ink-2}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    height: "36px"
  company-race-row-on:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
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
  watch-pill:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-2}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 12px"
    height: "32px"
  new-events-bar:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper-white}"
    typography: "{typography.label}"
    rounded: "{rounded.hairline}"
    height: "36px"
  new-events-bar-hover:
    backgroundColor: "{colors.ink-2}"
  site-footer:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink-2}"
    typography: "{typography.body}"
    padding: "32px 40px 48px"
---

# Design System: Compromised

## Overview

**Creative North Star: "The Instrument Log"**

Compromised reads like a well-kept log with gauges beside it. The owner's mark is monochrome, so its near-black (#111111) is the ink on a white page; one grey surface (#F4F4F3) is the tint for anything held or pressed, teal carries every count and red only attacker claims. Each incident is a post that reads like a short report, in the page's own ink: the event's headline, one line of who, what and when, one sentence, the evidence with each outlet a link to its report, then the picture, then quiet actions. Nothing is written or laid on the picture. Posts, the calendar and the overview stand on the page unboxed; hairlines part the overview's blocks. The first page is the feed (there is no separate Feed since #19); on a desktop it is three columns: a sticky sidebar that holds only the filters on the left, the feed at the centre, which dominates, and one quiet overview on the right. Nothing is set as a front page; each post is headed by the event itself, and a report's own headline is only the title of its link in the evidence.

The masthead is calm: the owner's terminal-C lockup at the left, the destinations centred with the current one underlined, and only what a visitor acts on at the right (a tinted Search pill and the theme switch). It carries no rule, no status and no tagline. The tagline is the first page's title; the sources' status lives in the footer. Colour does work, never decoration: one teal ramp carries every count (the calendar's days, the globe's places, the chart's spike months, the companies' bars), and one red is kept for the things that must stand apart (attacker claims, live state, failing sources). Statuses are told apart in words, never by small coloured squares, and no label is set in monospace capitals. The page has two control styles and no more: a *choice* is words, the chosen one underlined; a *command* is a hairline pill. Motion is short, eased on one curve, never loops, and is zeroed under reduced motion. The owner's standing rule governs everything that might decorate: "no vibecoded signs and such please. no glowing dots."

Light is the default for every visitor; dark sits behind the masthead's switch, on near-black #09090B with near-white ink, and flips every token, including the count ramp, whose anchor inverts so more is lighter. The post follows the theme like the rest of the page.

**Key Characteristics:**
- White page, #111111 ink, Surface #F4F4F3 as the single tint; teal for counts, red for claims; no shadows, frames or slabs on the page.
- The owner's lockup as he drew it (light and dark files, the word outlined in his file); his mark alone below 360px.
- Posts read words first: headline, meta line, sentence, evidence, action, then the picture (a photo at 3:2, 4:3 on phones, or the organisation's mark on a 4:1 light band), then quiet actions. Claims and releases are text posts with no picture.
- Nothing is framed: posts, the calendar and the overview stand unboxed, the overview's blocks parted by hairlines.
- Two control styles: a choice (words, the chosen one in ink and underlined) and a command (a hairline pill).
- Helvetica Neue through the system stack; no shipped font files.
- Monospace only for figures, times, dates, counts, scores and identifiers, in lower case and title case as written, at 12px.
- One teal ramp for counts; one red for claims, live and failing state.
- Flat and still: no shadows, glows, blur, gradients or looping loaders anywhere, the pictures included.

## Colors

Decided on 2026-11-28, after the owner's logo turned out to be monochrome (the terminal C in #111111, or white on dark): it prescribes no colour, so each colour here earns its place by a job. White paper, the mark's near-black as ink, one quiet grey surface step, a teal ramp for everything that is a count, and one red kept for attacker claims so a claim never looks like a figure. The teal stays until the owner chooses from the three palettes in `docs/design/checkpoint/palette-options.png`.

### Signal
- **Claim Red** (#D92727, light; #EF5A55, dark): attacker claims and nothing like them. The "Claimed by attackers" trust label, the "Live" word (the footer's status), a source's "Failing" and the sources' failing count. 4.92:1 on white, 4.59:1 on its soft ground; dark lifts it to #EF5A55 (5.93:1 on the ground).
- **Claim Red Soft** (#FEF5F4; #2A1312 dark): the red's ground, for the sample-data banner and attacker-name chips only.

### Neutral
- **Paper White** (#FFFFFF): the page, the overview, the post and its More menu.
- **Surface** (#F4F4F3): the one surface step, for anything held or pressed, and the ground a picture loads on: the Search pill, the chosen company row, a pressed corner action, the post's picture while it loads and the organisation's mark band, a menu item's hover, popovers.
- **Ink** (#111111, the mark's): headings, post headlines, the organisation in the meta line, the evidence's outlet links and trust label, the chosen choice and its underline, a command's label and hover edge, scores, the theme switch's disc, the corner-action discs, the new-events bar, focus rings.
- **Ink 2** (#3B3B3A): a post's sentence, block sentences, unchosen choices, "Read at", the post's quiet actions, notes in the meta line ("Under investigation", "On your watch list"), company names, the sources' state line, footer text.
- **Ink 3** (#61615F): the meta line, the sidebar's group names, the calendar's line, the picture's caption, the counting rule under the title, quiet nav links, source states, empty and error states (5.64:1 on the surface).
- **Hairline** (#E5E5E2): every border and rule: the overview's dividers, the rule above Watching, a command's edge, the rule above an open Details, the More menu's edge, the underline under an outlet link at rest, the theme switch's edge, place rows, the footer's top rule.
- **Hairline Strong** (#111111): a full-ink rule for the rare edge that must read as a stop; a command's edge on hover.
- **Night Ground / Night Surface / Night Ink** (#09090B / #18181B / #F5F5F4): the dark theme's page, tint and ink (the mark's white, softened a step).

### Count Ramp
- **Heat 1 to Heat 4** (#6FB9B0, #3A9389, #1D6D65, #0E4743): one teal hue, light to dark, for 1, 2, 3 and 4-or-more (2.27, 3.67, 6.13 and 10.49:1 on white). In dark it runs #2A5A55 to #A9E3DC, more is lighter. The calendar's days and the companies' bars take the step for their count, always with a line that says so (the calendar's "Fewer ▢▢▢▢ More", the companies' sentence). Heat 3 also colours the globe's place dots and the chart's spike months (6.13:1 on white, 8.51:1 on night ground), so every "more than usual" on the page reads in one colour.
- **Heat 0** (#E5E5E2; #27272B dark): "None", a tracked day with nothing recorded: a grey fill outside the ramp.
- **No Data** (#F3F3F1; #141417 dark, token `--c-heat-untracked`): a day we hold nothing for, before tracking began or still to come in the year: the faintest cell, one quiet treatment for both, outside the ramp.

Event tiles (the ground of the lettermark avatar) take one of five near-white grounds (stone, sage, slate, sand, clay), picked by organisation name so one company always looks the same, each with a 1px inner ink hairline at 8%. They are a fixed set, not a palette for new uses.

### Named Rules
**The One Red Rule.** Claim Red marks attacker claims, live state and failing sources, and nothing else; never a count, a spike or a decoration. If a red element is not one of those, it is wrong.

**The Words-Not-Hue Rule.** Trust statuses and source states differ by wording, never by colour or a glyph; only "claimed" and "Failing" turn red.

**The Honest Empty Rule.** A day with no data is the faintest empty cell, "None" a firmer grey, and a count a teal step: absence of data, a count of zero and a count never look alike, and the calendar's line says since when it counts ("Since 29 Oct"). Only a day with incidents can be chosen.

**The Teal Counts Rule.** The teal ramp is for counts (the calendar's days, the globe's places, the chart's spike months, the companies' bars) and nothing else; it never marks a status.

## Typography

**Display Font:** Helvetica Neue (with Helvetica, Arial, sans-serif)
**Body Font:** Helvetica Neue (same stack; there is one sans)
**Label/Mono Font:** ui-monospace (with SF Mono, Menlo, Consolas, Liberation Mono)

**Character:** One Swiss sans in bold, medium and regular does all the talking; the monospace is a tabular instrument face that appears only where a value is read as data.

### Hierarchy
The first page's steps: 38 (title), 22 (a post's headline, the feed's heading), 15/16 (body, block titles), 13/14 (meta, evidence) and 12 mono (times, counts).
- **Wordmark:** none set in type; the owner's lockup carries the word, outlined in his file.
- **Page title** (bold, 30px/34px on phones, 38px/42px from 640px, -0.03em): "The internet's incident log" as the head of the centre column, with one 16px ink line of fact beneath (the count in bold mono), then the counting rule once, 13px ink-3.
- **Post title** (bold, 22px/28px, -0.015em, ink, `text-wrap: pretty`): the event's headline at the head of a post, linking to its page. On the incident's own page it is the h1, 30px/36px (38px/42px from 640px).
- **Headline** (bold, 22px/28px, -0.01em): the feed's heading ("Latest incidents", a view, a company, a place or a day).
- **Title** (bold, 16px/22px): an empty state's title.
- **Title, instrument** (bold, 15px/20px): each overview block's title and the calendar's "Incidents each day".
- **Nav** (regular 15px/20px): the masthead's destinations (ink-3; medium ink when current); every choice in the sidebar and the phone row (ink-2; ink and underlined when chosen).
- **Body, card** (regular, 15px/22px, ink-2): a post's one sentence, three lines at most within 68ch; empty-state sentences.
- **Body** (regular, 14px/20px): the evidence (68ch), block sentences, the sources' state line, company names, the period choices, a command's label (medium), the More menu's items, the footer.
- **Label** (regular or medium, 13px/18px): a post's meta line (ink-3, the organisation medium ink), the post's actions (ink-2), the sidebar's group names (bold ink-3), the calendar's line, source rows, the counting rule, the How definition list.
- **Caption** (regular, 12px/16px, ink-3): the picture's caption ("Image: <publisher>") and its stepper, the footer's status line.
- **Figure** (monospace, 12px, tabular figures): counts, times, dates, "1 of 3", CVE ids; the statement's count in bold at 16px, and on the incident's page the evidence-confidence number in bold beside "/100".

### Named Rules
**The Mono Means Data Rule.** Monospace is for figures, times, dates, counts, scores and identifiers. A word set in mono is a defect, and nothing is set in monospace capitals.

**The Plain Sentence Rule.** Every instrument has a bold title and at most one plain sentence saying what it shows; no label sits above a heading.

## Layout

A centred page that grows with the window up to 1600px with side gutters of 16px on phones, 24px from 640px and 40px from 1024px.

**Masthead.** From 768px a three-part grid: the brand at the left, the destinations centred, Search and the theme switch at the right; 20px above and below. Below 768px the brand shares a row with a 40px round search link and the switch, and the destinations take a second row (left out on pages whose bottom tab bar already carries them). No rule beneath.

**The shell (the first page; there is no Feed since #19, `/feed` redirects here with its query).** From 1024px three columns 32px apart: left 200px, centre fluid, right 300px; from 1280px left 220px, right 340px, 48px apart; no rules between them. The posts take the centre column's full width; side columns align to the top, and both hold in view while the posts scroll: a column shorter than the window holds 16px from the top; a taller one scrolls with the page until its bottom meets the window's bottom, then holds (nothing scrolls inside a column, so nothing is clipped).
- *Centre:* the page title, its one line of fact, the counting rule (said once on the page, `data-slot=rule`), the new-events slot, the calendar, then the heading for what is shown, a command chip for a chosen day, company or place, the posts and "Show N more".
- *Left, the sidebar:* only the filters. View (Incidents, Vulnerabilities, Research), then Watching below a hairline, then Type (Any type, Breaches, Ransomware; for Vulnerabilities, Any vulnerability, Known to be exploited), Date (Any time, Past 7 days, Past 30 days), Organisation (a select) and Sort (Latest, Trending), each group under a 13px bold ink-3 name. The address keeps it all: `?view=`, `?type=`, `?exploited=1`, `?days=`, `?company=`, `?sort=trending`, `?watching=1`; old `?tab=` addresses land on their view.
- *Right, the overview:* one column with no frame, its blocks parted by hairlines, 24px above and below each: the globe, "Flaws attackers are using", Companies hit most, Sources.
- *Below 1024px:* one column in reading order: the title, the calendar, one row of the views and Watching with "Filters" at its end (the rest open beneath it, under a hairline), the heading, the whole feed, then the overview. The overview never sits between posts. Never a sideways scroller.

Posts stack 56px apart with no frame. Inside a post the meta line sits 8px under the headline, the sentence and the evidence 10px apart, the picture 16px below the words, its caption 6px below the picture and the actions 8px below that.

**Footer.** A hairline above, then the brand, the tagline as a sentence and the sources' status at the left, footer links at the right (stacked on phones), clear of the bottom tab bar where there is one.

Spacing steps run 4, 8, 12, 16, 24, 32, 40, 48, 56px. Touch targets on phones are at least 32 to 44px (nav links, the search link, choices, commands, the post's actions). Breakpoints: 360px (the lockup), 480px (the calendar's year), 640px, 768px, 1024px, 1280px.

### Named Rules
**The No-Box Rule.** Nothing on the first page is boxed: not a post, not the calendar, not the overview (the owner: "im not a fan of the border around each post look", "get rid of the box around the incidents each day section"). Space, the headings and hairline rules do the separating; never a frame, a fill, a tinted panel or a shadow.

**The Said-Once Rule.** Each fact appears once on the page: the counting rule under the title, the number of outlets in the evidence, a time in the meta line. Each instrument says one fact, not how to read itself.

## Elevation & Depth

The page is flat. No element carries a drop shadow; depth is conveyed by hairlines, by the single Surface step, and by inversion (the theme switch's disc, the corner-action discs, the new-events bar and the calendar and globe tooltips are ink-filled with white type). Nothing is laid on a picture: no glass, shade, credit pill or words. The overlays are the map dialog, on a 30% black scrim, and a post's More menu, white with a hairline edge. Avatars and event tiles use a 1px inset hairline, not a shadow.

### Named Rules
**The Flat-Ledger Rule.** No shadows, glows, blur, blur halos, bloom or gradient washes, at rest or on hover, on the page or on a picture. If something must stand forward, invert it to ink or hold it in surface.

## Shapes

Radii by role. **Pictures** (a post's photo or mark band) take 16px corners. **What floats** (a post's More menu, popovers) takes 12px. **Controls** are pills or discs: nav links, the Search pill, the theme switch, commands, company rows, the picture's stepper buttons and the corner-action discs. Choices carry no shape at all: they are words. The shadcn base radius of 2px remains for the new-events bar, chart tooltips, dialogs, inputs, small primitives and the calendar's day squares and swatches. The chart's bars take a 4px top-corner radius at their data end; the company bars are 4px tall with 2px ends.

Circles appear where the data is round (the globe and its place dots, whose area grows with the count), as the organisation avatar (40px; 26px in company rows; small in a post's meta line), the theme switch's disc and the corner actions. Squares appear only where the data is a grid: the calendar's days and the four swatches in its line. The owner's mark is drawn as he supplied it.

### Named Rules
**The Three Radii Rule.** Pictures 16px, what floats 12px, controls round. A new corner value is a defect.

**The No-Marker Rule.** No small square or dot stands for a status: trust, source health and live state are said in words.

## Components

### Brand Lockup
The owner's horizontal lockup as he drew it (the terminal-C mark and "Compromised", the word outlined), his light-ground file or, in dark, his dark-ground one, 26px tall in a fixed 32px box so the masthead never reflows; his mark alone (26px) below 360px or where compact. Read from `lib/brand.ts`; favicon, .ico, touch and manifest icons are his files, and the first page's social image draws the lockup. To change the logo, replace the files, not the component.

### Masthead
- **Nav links:** Incidents, Lookup, How we score; 40px tall, 12px side padding, 15px ink-3; hover to ink; the current one medium ink with a 2px ink underline 6px above its box's foot (the owner: "instead of the pill around the selected page have it underlined"). Plain links with `aria-current`.
- **Search pill:** 40px Surface pill, 104px wide with a 16px lens and "Search" in 14px medium ink; opening it widens it to 288px on a 320ms overshoot curve and reveals the field. Phones get a 40px round Surface link instead.
- **Theme switch:** 72 by 40px, hairline edge on the page white, a 32px ink disc that slides between sun and moon (14px icons).

### Controls
The first page has two control styles (`components/log/controls.ts`), and only these.
- **Choice:** words, at least 32px tall, 15px ink-2; hover to ink; the chosen one ink with a 1px ink underline 6px below. No fill, pill or border. Views, Watching, types, dates, the sort, the companies' periods (14px there), and the organisation select, chosen when set. The post's own actions follow it at 13px.
- **Command:** a 36px hairline pill, 16px side padding, 14px medium ink, its edge turning ink on hover. Show more, Open the map, and the chip that clears a chosen day, company or place (with a cross).
- **Watch pill (Lookup):** Surface ground, 32px, 12px side padding, eye icon and "Watch", 13px medium ink-2; when watching the text goes ink and the eye's stroke thickens. The width for "Watching" is always reserved.

### Calendar Strip
The first page's lead instrument, with no frame (the owner: "get rid of the box"): "Incidents each day" (Title, instrument) and, at the right of the same row, one 13px ink-3 line in place of a key, sentence and note: "Since 29 Oct · Fewer ▢▢▢▢ More", the four swatches the ramp's steps at 10px. Then the calendar year, January to December, as 53 week columns of seven days, the squares sized from the centre column's width so the grid ends flush with the posts, month names beneath. It is the flat year only: there is no standing view and no switch, and the period never changes. Its height is reserved in CSS so drawing it never shifts the page. Below a 480px column (phones, and the centre column at 1024px) it shows the recent weeks that fit at a choosable size, ending this week, never a sideways scroller. Days still to come and days before tracking are empty cells. Only a day with incidents can be chosen: it filters the posts and shows a command chip with the day and a cross under the heading; choosing it again, or the chip, shows every day. Empty and quiet days show their date and "Not tracked yet", "Still to come" or "No incidents recorded" in the inverted ink tip and nothing more.

### Post
Every incident, on the first page, in search and lookup results and at the head of its own page, is one post (`components/bencho-pro/source-card/`; it began as Bencho's Cover player, of which only the stepping picture is kept). No frame, no glass, no shade: type and space make the hierarchy. In order:
1. **Headline** (Post title, ink): the event's headline, linking to its page; a newly arrived one fades in word by word.
2. **Meta line** (Label, ink-3, parts parted by middle dots): the organisation with its small round mark (medium ink), the kind, "First reported" with the time in mono, and in ink-2 any note ("Under investigation", "On your watch list").
3. **One sentence** (Body, card): what happened, AI summaries labelled; a release says what it holds.
4. **Evidence** (Body): the trust label in words and a full stop (medium ink; red when claimed; struck through when disputed), then "Read at" in ink-2 with each outlet a link to its report, in the order they reported (ink, a hairline underline that turns ink on hover; an attacker's own post marked "(attacker claim)"). No score on a post.
5. **Action line**, only when a source says what to do.
6. **Picture**, after the words: the showing report's photo at 3:2 (4:3 on phones), fading in over Surface once loaded, 16px corners, nothing on it; under it a caption row, "Image: <publisher>" at the left and, with more than one picture, a text stepper "‹ 1 of 3 ›" at the right (32px round step buttons; arrow keys and a sideways swipe step too; a polite live region names the picture). With no photo, the organisation's mark (or its letter) in ink on a 4:1 Surface band, so a mark never reads as a photo. When a report sent a picture that fails to load, the mark keeps the picture's 3:2 box and the caption keeps its row, empty, so nothing below moves. An attacker claim never shows a photo, and claims and vendors' releases are text posts with no picture at all.
7. **Actions** (Label, ink-2, 20px apart): Watch <organisation> (ink and underlined when watching), Share (the share sheet, or copies the link and says so in a small tip), Details (opens, under a hairline, the How / Named by a source list, the CVEs and sources, and a link to the incident's page "with its evidence confidence"), and More on touch or narrow screens, which opens a 200px white menu with a hairline edge holding Show only <organisation> and Copy link.
- **Motion:** the picture's 220ms fade-in and crossfade between pictures; the headline's arrival fade. Nothing advances on its own, nothing drifts, pops or blooms, and there is no shader. Under reduced motion it simply changes.

### Corner Actions
From 1024px on a pointer that hovers (Bencho's Action node, MIT), **Show only <organisation>** (narrows the log in place; elsewhere a link to `/?company=`) and **Copy link** (the incident's page) fold out of the post's top-right corner when the pointer is over the post or keyboard focus is in it: 32px ink discs with white 15px line icons on the block's springs (bounce 20), about 50ms apart, folding back in reverse. They ride along the post's top edge to the left of the corner, 6px above it, 40px apart, inside the centre column. An invisible pad bridges the air so they can be reached. Folded, they are hidden altogether (the words give them no ground to hide behind) and out of the tab order; More is not drawn where they are. Watch, Share and Details are words at the post's foot for everyone, so nothing depends on hover. Under reduced motion they appear at once. A hover grows a disc by a tenth; nothing else changes.

### Overview
The right column, one quiet overview with no frames: each block a bold title (Title, instrument), at most one sentence (Body, ink-2) and the thing, parted from the next by a hairline.
- **Globe** ("Where the organisations hit are based"): one fact line (where most were in the period, and how many are not placed), a dotted world in ink at 220px (180px on phones), places as solid Heat 3 dots whose area tracks the count, then "Open the map" as a command. There is no compact place list: the map has it. The globe chooses in place: its turn and lean hold while the pointer is over it, a press lands within 18px of a dot, and choosing a dot turns the globe there and narrows the posts to that place, with a chip to clear it. The map dialog's list of a place's incidents is grouped by name with a count, newest first, six then "Show all", scrolling inside the panel.
- **Flaws attackers are using:** its sentence states the basis ("Flaws added to the US government's list of exploited vulnerabilities (CISA KEV), by month"); grey columns, spike months in Heat 3 with their value above; while a month is active the others mix toward the surface instead of fading.
- **Companies hit most:** see below.
- **Sources:** one 14px ink-2 state line ("14 sources checked: 1 failing, 2 late", the failing count red; "all working" when none are in trouble), then the sources failing first, then late, then not checked, three shown, each a 13px row with the name in ink and its state in words at the right ("Checked 18:22", "Late, checked …", "Not checked yet" in ink-3, "Failing" in red); then "Show all N sources" as an underlined 13px medium ink button with `aria-expanded`. No square.

### Companies Hit Most
In the overview (Bencho's Race bars, the owner's ask): the title, one sentence ("Incidents in which each was itself hit."), a 7 / 30 / 90 days choice in the choice style (14px words, the chosen one underlined), then up to six ranked rows, each a 36px round button: the company's 26px round mark (the site's one company mark: logo, else lettermark on its tile ground), the name (14px ink-2, truncated) over a 4px bar, and the count in mono at the right. The bar's length is the number of distinct incidents in which the company was itself hit in the period, against the highest count in any period; its colour is the calendar's teal step for that count (1, 2, 3, 4+). Rows keep their place in the DOM and slide to their new rank when the period changes (320ms ease-out, no bounce, none under reduced motion). Pressed, a row sifts the posts to that company and holds the Surface tint with medium ink.

### Evidence Confidence (the incident's page)
The score appears only on the incident's own page, as a line under its evidence: "Evidence confidence N/100 · How we score", the number bold in mono ink, "/100" 12px mono, How we score a link with a hairline underline. The words and the number are hidden from screen readers (the link is not); a screen-reader note says the label, the score and the sources together in their place. No glyph, no bar.

### Event Page
The incident's own page (#19): the post at its head, 880px wide, with its headline as the page's h1 (not a link), its evidence with the evidence-confidence line, and its pictures to step through. Then a record, not an article: rows split by hairlines, each with its name (15px bold ink) in a 180px column at the left (above it on phones): What happened (17px/27px ink, AI summaries labelled), What to do (only when a source states it), Timeline (every report in publication order, its time and publisher in mono ink-3, its headline linking out), How it happened, and Technical details last. Its title and share metadata are the incident's name.

### Site Footer
A hairline above; the brand lockup, the tagline as a 14px ink-2 sentence and the sources' status (12px: the state in words, red and medium when live, then "Sources checked" and the time in mono) at the left; How we score, Lookup and Search as 14px ink-2 links at the right, underlined on hover.

### New-Events Bar
The one full-width filled button: ink ground, white 13px type, "N new events · Show", hover to ink-2, 2px corners.

## Do's and Don'ts

### Do:
- **Do** use the palette tokens: white page, the mark's #111111 as ink, Surface #F4F4F3 for every held or pressed tint, #09090B as the dark ground.
- **Do** write every incident as the Post, in this order: headline, meta line, one sentence, evidence, action line, picture, quiet actions.
- **Do** head a post with the event itself, and give the evidence in words with each outlet a link to its report.
- **Do** keep the score to the incident's page, as "Evidence confidence N/100" with How we score beside it.
- **Do** let posts, the calendar and the overview stand on the page unboxed, parted by space and hairlines.
- **Do** use one of the two control styles: a choice (words, the chosen one underlined) or a command (a hairline pill).
- **Do** keep to the radii: 16px pictures, 12px for what floats, fully round for controls.
- **Do** keep the sidebar to the filters, and say the counting rule once, under the page's line of fact.
- **Do** keep the masthead to the brand, the centred destinations and the actions a visitor takes (Search, theme); put status in the footer.
- **Do** give every instrument a bold title and at most one plain sentence saying what it shows.
- **Do** set every figure, time, date, count, score and identifier in monospace with tabular figures, and only those.
- **Do** encode counts with the teal ramp and always pair it with a line that names what the steps mean.
- **Do** draw unknowns honestly: days with no data as the faintest empty cell, unplaced incidents counted, a missing photo as the organisation's mark on a light band.
- **Do** use the motion tokens: 140ms for hover and focus colour, 220ms for state changes and crossfades, 320ms for arrivals, on the ease-out curve (the corner actions alone ride springs), and zero them under reduced motion.

### Don't:
- **Don't** use Claim Red for anything but attacker claims, live state and failing sources.
- **Don't** show a photo for an attacker claim; a tracker's images are leak-site screenshots.
- **Don't** write, lay or blur anything on a picture: no glass, shade, credit pill, headline or button on it.
- **Don't** put a score on a post.
- **Don't** mark a status with a small square or dot; say it in words.
- **Don't** set labels in monospace or in uppercase.
- **Don't** add a third control style: no filled or toggled pills, segmented switches or boxed rows for choosing.
- **Don't** let anything loop or advance on its own: skeletons hold still, a picture steps only when asked, and the content's arrival is the only motion.
- **Don't** put a rule, status line or tagline in the masthead.
- **Don't** add engagement signals (likes, replies, reposts, followers, views, outlet tallies as controls) to any post.
- **Don't** frame a post, a block or the calendar, fill one with a tinted ground, or lift anything with a shadow.
- **Don't** add glow, bloom, blur, blur halos, pulsing, radar pings, drift, pops, shaders, gradient washes, emoji or decorative sparkle ("no vibecoded signs and such please. no glowing dots.").
- **Don't** put a kicker or eyebrow label above a heading.
- **Don't** ship font files or introduce a second sans or a display face.
- **Don't** redraw, recolour or crop the owner's mark.
- **Don't** use neon, Matrix imagery, hooded figures, shields or threat maps in the site's own graphics; publishers' photos are shown as sent, with credit. Never plot attack origin.
