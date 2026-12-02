---
name: Compromised
description: The internet's incident log, as a calm feed. Neutral ink on a white ground, one quiet grey for the menu and what is held, pictures with soft corners, and red kept for attacker claims and failures; colour beyond that is undecided.
colors:
  paper-white: "#ffffff"
  surface: "#f4f4f3"
  ink: "#111111"
  ink-2: "#3b3b3a"
  ink-3: "#61615f"
  hairline: "#e5e5e2"
  focus: "#111111"
  claim-red: "#d92727"
  claim-red-soft: "#fef5f4"
  warm-ground: "#f6f2ec"
  warm-surface: "#ece6dc"
  warm-hairline: "#ddd5c8"
  claim-red-warm: "#c81f1f"
  night-ground: "#09090b"
  night-surface: "#18181b"
  night-ink: "#f5f5f4"
  night-ink-2: "#c7c7c4"
  night-ink-3: "#9c9c98"
  night-hairline: "#2a2a2d"
  claim-red-night: "#ef5a55"
  count-0: "#e5e5e2"
  count-1: "#6fb9b0"
  count-2: "#3a9389"
  count-3: "#1d6d65"
  count-4: "#0e4743"
  count-untracked: "#f3f3f1"
typography:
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
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink}"
  side-menu:
    backgroundColor: "{colors.surface}"
    width: "{spacing.menu-width}"
  featured-picture:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.featured}"
  post-card:
    rounded: "{rounded.picture}"
  latest-thumbnail:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.small}"
    width: "96px"
  term-popover:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper-white}"
    typography: "{typography.small}"
    rounded: "{rounded.small}"
    padding: "14px"
  report-popover:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.small}"
    padding: "16px"
  note-field:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: "8px 10px"
---

# Design System: Compromised

## Overview

**Creative North Star: "The Four-Answer Feed"**

A calm feed that answers four plain questions per incident, never a security news front page. One featured incident is told large, the latest sit beside it, then rows by what a reader should do. Every post, at every size, gives its answers in the same order and the same words: what happened, who is affected, how sure we are, what to do. The look is quiet on purpose: neutral ink on a white ground, one surface grey for the menu and anything held, pictures with soft corners, and words before decoration. It refuses the security-news default of a dense headline wall with category tags, tickers and threat imagery.

The shell is a light left menu beside content that uses the whole width, with the owner's lockup centred over the content and search at the right. Density is a reading density, not a dashboard's: spacing separates where a box would elsewhere, a hairline parts the large blocks, and the instruments (globe, calendar, charts) live on Trends, not on the first page.

Colour is not decided. The owner will choose from `docs/design/checkpoint/palette-options.png`; until then the system is neutral ink, with the teal count ramp used only on Trends and red kept for attacker claims and failures. A warm ground exists only to show the owner the same page on a warm paper for sign-off; no reader can reach it.

**Key Characteristics:**
- Neutral ink on white, one surface grey, red only for claims and failures; colour pending the owner's choice.
- The Helvetica Neue system stack throughout; monospace only for times, counts and identifiers.
- Pictures carry the page: 20px featured, 16px cards, 12px thumbnails, no frames around cards.
- A 240px left menu, content up to 1560px, a bottom bar and a menu sheet on phones.
- Two control styles only: a choice (underlined words) and a command (hairline pill).
- Flat: one shadow on the floating phone bar, a soft one on popovers, none elsewhere.

## Colors

Neutral by default and undecided beyond that: ink and greys carry everything, red is a signal, and teal counts only where something is counted.

### Primary
- **Claim Red** (claim-red): attacker claims, failing sources and error messages, and nothing else. A claim's trust wording is set in it wherever it appears; a claim never shares its colour with a count. 4.92:1 on white.
- **Claim Red, Warm** (claim-red-warm): the same red a step darker on the warm sign-off ground, so it keeps AA there (5.13:1 on the ground, 4.61:1 on the warm surface).
- **Claim Red, Night** (claim-red-night): the red lifted for the dark theme (5.9:1).
- **Claim Red Soft** (claim-red-soft): the faint tint behind a claim where one needs a ground.

### Secondary
- **Count Teal ramp** (count-1 to count-4, with count-0 for "none recorded" and count-untracked for days with no data): one hue, light to dark, for 1, 2, 3 and 4 or more. Used on Trends only (the calendar's days, the globe's places, the chart's spike months). The dark theme flips the ramp so more is lighter.

### Neutral
- **Paper White** (paper-white): the ground every reader gets, and the current place's fill in the menu.
- **Surface Grey** (surface): the menu's ground, a picture's waiting ground, and anything held or pressed.
- **Ink** (ink): headlines, titles, the words of a post; 18.9:1 on white. Also the focus ring.
- **Ink 2** (ink-2): running text, purpose lines, menu rows at rest; 11.2:1.
- **Ink 3** (ink-3): metadata (kind and who, dates, captions, the guidance caution); 6.2:1, and at least 5.0:1 on the menu's ground.
- **Hairline** (hairline): the one rule between large blocks, the incident page's row dividers, and the command's border.
- **Warm Ground, Warm Surface, Warm Hairline** (warm-*): the sign-off variant set on `<html>` by the screenshot script. Not reachable from the interface.
- **Night Ground, Surface, Ink 2, Ink 3, Hairline** (night-*): the dark theme behind the switch.

### Named Rules
**The Undecided Colour Rule.** No new hue enters the system until the owner picks from the palette options. Neutral ink does the work; teal stays on Trends.

**The Claim Red Rule.** Red marks an attacker claim or a failure and nothing else: never a count, a brand accent, a link or a highlight. On the warm ground it steps darker.

**The Sign-Off Ground Rule.** The warm ground is a screenshot variant for the owner's choice, never a theme a reader can switch to.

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

The first page puts the featured incident and Latest side by side from 1024px (about 1.75 to 1, Latest at least 300px, a 48px gap, 64px from 1280px), then a hairline (56px above, 48px below), then theme rows 64px apart. A theme row's title and purpose line sit at the left with See all and previous/next at the right; its cards are one scroller: three visible on a desktop paging by three, two from 640px, and 82% wide on a phone so the next card peeks in, snapping whole. Everything, the themes and My services show the same cards in one to four columns (24px across, 48px down).

The incident page is a reading column up to 820px beside a 260px actions column held in view; each answer is a row with its name at 180px on the left from 768px and above it on phones, parted by hairlines.

Below 1024px the menu becomes the Bencho tab bar at the foot (Home, Everything, My services, Trends, then Menu), and Menu opens the whole list, the theme switch and Sign in in a sheet from the left, up to 320px wide. The footer clears the bar.

### Named Rules
**The Spacing-Not-Boxes Rule.** Spacing and the occasional hairline separate blocks; cards and sections carry no frame or fill.

**The Said-Once Rule.** A fact appears once per page: an incident shows once on the first page, and the counting rule is said once on Trends.

## Elevation & Depth

Flat. Depth comes from the surface grey against white and from pictures, not from shadows. Two exceptions are functional: the floating phone tab bar, which must read above scrolling content, and popovers, which keep shadcn's soft default. The featured band is a legibility shade, not depth.

### Shadow Vocabulary
- **Floating bar** (`box-shadow: 0 0 0 1px color-mix(in srgb, var(--c-ink) 8%, transparent), 0 6px 24px -8px color-mix(in srgb, var(--c-ink) 30%, transparent)`): the phone tab bar only.
- **Popover** (Tailwind `shadow-md`, with a 1px hairline ring): the term explanation and the report form.

### Named Rules
**The Legibility Shade Rule.** The only gradient is the fade under the featured headline: ink at 86% at the foot, 80% to 62% of its height, clear above, so white text keeps at least 7.5:1 over any photo. When the picture is a logo shown whole or the organisation's mark, the fade goes and the headline sits under the picture in ink.

## Shapes

Soft, rounded pictures in three sizes that say how large a post is: 20px for the featured picture, 16px for card and incident-page pictures, 12px for Latest thumbnails and for popovers. Menu rows round at 10px, the note field at 8px, commands and icon buttons are full pills or circles. Cards themselves have no frame: the picture is the only shape. A picture too small for its frame (under 60% of its width) is shown whole, centred on the surface grey with padding, rather than blown up and cropped; with no photo, the organisation's mark or name sits on the surface grey.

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
- **Side menu:** rows of an 18px icon and a word on the surface grey, 40px high with 10px corners; at rest ink-2, hover ink, the current place filled with the page's own ground in ink at weight 500. Themes sit under a small bold ink-3 heading, indented to the words. Sign in at the foot.
- **Phone:** the Bencho tab bar, a softened-square bar a step darker than the page with one light tile sliding under the chosen item, which opens to show its name; Menu opens the sheet.

### Featured post (signature)
The picture at 16:10 (4:3 on phones) with 20px corners, the kind-and-headline band over its foot on the legibility shade, the headline in white. Under it: what happened (three lines), kind and who, how sure and first reported, what to do.

### Latest row
A 96px thumbnail at 4:3 with 12px corners, then the headline (15px bold, three lines at most) and one meta line: how sure (red for a claim) and when.

### Post card
The picture at 3:2 with 16px corners, the headline, one line of what happened, kind and who, how sure and when, then what to do in its compact form. No frame; the whole card is one link through its headline.

### What to do
A source's advice behind a quote icon, "What to do, from the source:"; general guidance behind an info icon, always with its caution in ink-3 under it; with neither, "What to do: no source has said yet." in ink-3.

### Term
A term or CVE number stays as written with a dotted ink-3 underline; hover, press or keyboard opens an ink popover (12px corners, white text) with the term, its plain sentence and All terms.

### Inputs / Fields
- **Style:** the report form's note: hairline border, white ground, 8px corners, 14px text.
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
- **Do** set red only for attacker claims and failures, a step darker on the warm ground.

### Don't:
- **Don't** use glow, gradient washes, decorative dots or uppercase mono labels (the owner's bans). The featured fade is a legibility shade, nothing more.
- **Don't** put a kicker or eyebrow above a heading.
- **Don't** write a caption that repeats its heading.
- **Don't** add a third control style, a framed card, or a box where spacing can separate.
- **Don't** put the globe, calendar or charts on the first page; they belong on Trends.
- **Don't** add a hue before the owner chooses the palette, or use teal outside Trends.
- **Don't** ship a font file or a display face without the owner's decision.
- **Don't** show a photo on an attacker claim; its mark stands in.
