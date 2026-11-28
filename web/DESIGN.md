---
name: Compromised
description: The internet's incident log. Near-black ink on white, hairline rules, one muted red.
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
    fontSize: "17px"
    fontWeight: 700
    lineHeight: "22px"
    letterSpacing: "-0.01em"
  title-instrument:
    fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif"
    fontSize: "15px"
    fontWeight: 700
    lineHeight: "20px"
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
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  gutter: "16px"
  lg: "24px"
  xl: "32px"
  xxl: "40px"
components:
  button-outline:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.hairline}"
    padding: "0 10px"
    height: "28px"
  button-outline-hover:
    backgroundColor: "{colors.bench-grey}"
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
  toggle-period:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink-3}"
    rounded: "{rounded.hairline}"
    height: "28px"
    padding: "0 10px"
  toggle-period-pressed:
    textColor: "{colors.ink}"
  incident-card:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink}"
    typography: "{typography.title}"
  media-frame:
    backgroundColor: "{colors.bench-grey}"
    rounded: "{rounded.hairline}"
  trust-line:
    textColor: "{colors.ink-3}"
    typography: "{typography.label}"
  trust-line-claimed:
    textColor: "{colors.attacker-red}"
  place-row:
    textColor: "{colors.ink-2}"
    typography: "{typography.body}"
    height: "40px"
---

# Design System: Compromised

## Overview

**Creative North Star: "The Instrument Log"**

Compromised reads like a well-kept ledger with gauges on top: near-black ink on a white ground, hairline rules where other sites draw boxes, and figures set in monospace so they line up and read as data. Pages lead with instruments that answer one plain question each (where, when, how often), then list incidents named for what happened. Nothing is set as a front page; no publisher headline leads.

The system is flat and quiet. Depth comes from rules and one grey surface step, never from shadow. Colour is almost absent: one ink ramp carries every count, and one muted red is kept for the three things that must stand apart (attacker claims, live state, spike months). Motion is short and functional, eased on one curve, and zeroed under reduced motion. The owner's standing rule governs everything that might decorate: "no vibecoded signs and such please. no glowing dots."

Light is the default for every visitor; dark sits behind the header toggle and flips every token, including the count ramp, whose anchor inverts so more is lighter.

**Key Characteristics:**
- White ground, near-black ink, hairline rules instead of containers.
- Helvetica Neue through the system stack; no shipped font files.
- Monospace only for figures, times, dates, counts, scores and identifiers.
- One ink ramp for every quantity; one muted red for claims, live state and spikes.
- Flat: no shadows, glows, blurs, gradients or pulsing.
- Corners almost square (2px) everywhere.

## Colors

A near-monochrome palette: white paper, three inks, a warm grey hairline, one ink ramp for counts and a single muted red.

### Primary
- **Attacker Red** (attacker-red): the only hue in the system. Used for the "Claimed by attackers, not confirmed" trust label, the live ingestion square and its "Failing" states, the Feed's "Live" tag, and spike months in the exploited-flaws chart. Dark theme lifts it to a lighter coral so it holds contrast on near-black.
- **Attacker Red Soft** (attacker-red-soft): the red's ground, for the sample-data banner and attacker-name chips only.

### Neutral
- **Paper White** (paper-white): the page, cards and canvases. Pure white, never tinted.
- **Bench Grey** (bench-grey): the one surface step: the empty picture frame before an image loads, popovers, outline-button hover.
- **Ink** (ink): headings, incident names, scores, the new-events bar, the current nav tab's underline, focus rings.
- **Ink 2** (ink-2): body sentences under instrument titles, card summaries, secondary links.
- **Ink 3** (ink-3): metadata lines, captions, unselected nav tabs, empty and error states.
- **Hairline** (hairline): every rule and border: the header's bottom rule, the instrument band's dividers, rows in place lists, the trust line's top rule.
- **Hairline Strong** (hairline-strong): a full-ink rule for the rare edge that must read as a stop.

### Count Ramp
- **Heat 0 to Heat 4** (heat-0 … heat-4): one ink hue from rule grey to ink, for 0, 1, 2, 3 and 4-or-more incidents on a day. The first filled step clears 3:1 on white. Always shown with a key in words.
- **Heat Untracked** (heat-untracked): an outline colour only, for days before tracking began.

Event tiles (the picture stand-in) take one of five near-white grounds (stone, sage, slate, sand, clay), picked by organisation name, each a small step off the page with a 1px inner ink hairline at 8%. They are a fixed set, not a palette for new uses.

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
- **Title** (bold, 17px/22px): an incident's name on its card, wrapping with pretty breaks.
- **Title, instrument** (bold, 15px/20px): each instrument's title; also the nav tabs (15px, medium, bold when current).
- **Body** (regular, 14px/20px, ink-2): the one plain sentence under each instrument (max about 42ch) and card summaries (clamped to four lines).
- **Label** (regular, 13px/18px, ink-3): metadata lines, trust lines, captions, links like "Read the reports".
- **Figure** (monospace, 12px, tabular figures): counts, times, dates, ids; the trust score sets its number at 15px bold ink beside "/100".
- **Tagline** (medium, 11px, uppercase, 0.08em): the wordmark's tagline beneath it, and nowhere else.

### Named Rules
**The Mono Means Data Rule.** Monospace is for figures, times, dates, counts, scores and identifiers. A word set in mono is a defect.

**The Plain Sentence Rule.** Every instrument has a bold title and one plain sentence beneath saying what it shows; no label sits above a heading.

## Layout

A centred column (max 1240px) with side gutters of 16px on phones, 24px from 640px and 40px from 1024px. The first page stacks an instrument band over a card grid. The band is three equal columns from 1024px, separated by vertical hairlines with 32px inner padding; two columns at 768px (the chart spans both); a single stack below, each instrument opening on a hairline. It never becomes a sideways scroller. A hairline closes the band.

The incident grid is three columns from 1024px, two from 640px, one below, with 24px between columns and 40px between rows. Cards have no frame: the picture, then the text in a column, with the actions pinned to the bottom so rows align.

Spacing steps run 4, 8, 12, 16, 24, 32, 40px. Inside a card, elements sit 4 to 12px apart; between sections, 32px. Touch targets on phones are at least 44px (nav tabs, the search link, the reports toggle). Breakpoints: 640px, 768px, 1024px.

### Named Rules
**The Rule-Not-Box Rule.** Regions are separated by 1px hairlines, not by cards, panels or backgrounds.

## Elevation & Depth

The system is flat. No element carries a drop shadow; depth is conveyed by hairlines, by the single Bench Grey surface step, and by inversion (the new-events bar and the calendar and globe tooltips are ink-filled with white type). The only overlay is the map dialog, on a 30% black scrim. Event tiles use a 1px inset hairline, not a shadow.

### Named Rules
**The Flat-Ledger Rule.** No shadows, glows, blur halos, bloom or gradient washes, at rest or on hover. If something must stand forward, invert it to ink.

## Shapes

Corners are almost square: every radius in the component library resolves to 2px, so buttons, toggles, picture frames and dialogs share one near-crisp edge. The exploited-flaws chart's bars take a 4px top-corner radius at their data end. Circles appear only where the data is round: the globe, its place dots (area grows with the count), and the globe button's focus ring. Small squares are the system's glyph: trust glyphs (8px), calendar days, key swatches and the place-row marker.

## Components

### Buttons
- **Shape:** near-square corners (2px).
- **Outline (the common button):** white ground, hairline border, ink text, 28px tall, 10px side padding, 13px medium. "Open the map" is the reference.
- **Hover / Focus:** ground steps to Bench Grey; focus is a 2px ink outline offset 2px. Colour eases over 140ms.
- **Inverted bar:** the new-events bar is the one filled button: full-width, ink ground, white 13px type, "N new events · Show" with the count rolling; hover steps to ink-2. It sticks to the top while events wait.

### Toggles
- **Style:** outline toggles in a group (period 7 / 30 days; calendar flat / standing): transparent ground, ink-3 text, hairline border.
- **Pressed:** border and text go to ink; no fill.

### Cards / Containers
- **Incident card:** frameless. A 16:10 picture or event tile (2px corners, Bench Grey while loading, fading in over 220ms), then the bold 17px name linking to the incident page with an underline that fades in on hover, a 13px metadata line with mono figures, a four-line summary, an optional "How / Named by a source" definition list, the trust line on a top hairline, and at the bottom "Read the N reports" and Watch.
- **Reports expand:** opens by easing a grid row from 0 to full height (220ms), listing each publisher's headline with its mono time, earliest first.

### Navigation
- **Primary nav:** "Incidents", "Feed", "Lookup" as underline tabs: 15px medium ink-3; the current tab goes bold ink with a 2px ink underline that fades in. 44px tall. Beside the wordmark from 640px; on a row of their own under it on phones.
- **Header:** wordmark and tabs left; ingestion status, "How we score", search and theme switch right; a hairline beneath.

### Trust Line
The trust label, its 0-100 score and the sources it counted, as one inline sentence separated by middle dots: glyph and label (13px medium ink; red only when claimed; struck through when disputed), the score in mono with the number bold, then "Sources: …". The score never appears alone.

### Instruments
- **Globe:** a dotted world drawn in ink on the canvas (land brighter, sea a faint texture), places as solid ink dots whose area tracks the count, fading toward the rim. Choosing a place turns the globe to it and circles its dot with a 1.5px ring; the list of places beside it is the keyboard way in. Opens into a larger map in a dialog.
- **Calendar:** 13 weeks of day squares in the count ramp, untracked days outlined, a key in words beneath and a caption saying when tracking began. It can stand up into bars on request. Pointing at a day shows an inverted ink tip with its date and count.
- **Exploited-flaws chart:** grey columns, spike months in Attacker Red; while a month is active the others mix toward the surface instead of fading.

## Do's and Don'ts

### Do:
- **Do** separate regions with 1px Hairline rules and keep cards frameless.
- **Do** give every instrument a bold title and one plain sentence saying what it shows.
- **Do** set every figure, time, date, count, score and identifier in monospace with tabular figures, and only those.
- **Do** encode quantity with the one ink ramp (or dot area), and always pair it with a key or a number in words.
- **Do** draw unknowns honestly: untracked days outlined, unplaced incidents counted and named.
- **Do** use the motion tokens: 140ms for hover and focus colour, 220ms for state changes, 320ms for arrivals, all on the ease-out curve, and zero them under reduced motion.
- **Do** keep every corner at 2px.

### Don't:
- **Don't** use Attacker Red for anything but attacker claims, live state and spike months.
- **Don't** add glow, bloom, blur halos, pulsing, radar pings, gradient washes, emoji or decorative sparkle ("no vibecoded signs and such please. no glowing dots.").
- **Don't** put a kicker or eyebrow label above a heading.
- **Don't** ship font files or introduce a second sans or a display face.
- **Don't** add drop shadows; invert to ink when something must stand forward.
- **Don't** use neon, Matrix imagery, hooded figures, shields or threat maps in the site's own graphics; publishers' photos are shown as sent, with credit. Never plot attack origin.
- **Don't** let a publisher's headline lead; name incidents for what happened.
