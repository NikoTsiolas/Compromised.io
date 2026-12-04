---
version: 1
slug: "app-page-tsx"
primary_target: "app/page.tsx"
related_targets: []
---

# Home, the first page (`/`)

Scope: Home only (its frame, instruments, featured incident, poster rows, fix board and feed).
Mode: Read leaning Experience (a reader browses, understands and acts). Code-led; no comps.
Audience and job: ordinary people who are not security-savvy; see what touches what they use,
how sure it is, and do the one thing. Constraints: CLAUDE.md colour scheme and bans; real data
only; never tell a reader they are safe, exposed or compromised.

## Direction contract

THESIS: The incident log set like a serious magazine: ruled, gridded, pictures at real size,
the verdict in red where the byline goes, every story ending in its one action. It refuses the
default dashboard (equal outlined boxes, chip-title-pill cards) and the streaming poster wall.

OWN-WORLD: White ground, black ink, hairline rules (#3D0000 in the dark); Roboto Serif headlines
and summaries, Archivo interface, Martian Mono for data only; #950101 square-cornered action
buttons and verdict words; no boxes.

STORY: The reader sees the masthead and dateline, the globe, their own services (or picks them)
and the week's count; reads the lead incident and presses its one button; browses ruled rows;
clears the fix board; reads on in The latest.

FIRST VIEWPORT: Menu 232px left behind a hairline; lockup centred, search right; mono dateline
between rules; three hairline-divided instrument columns (globe 208px, the reader's area with a
2.5rem serif heading, a 4.5rem mono count); the featured incident 7/5 starts below.

FORM: The New Yorker's web home (masthead, ruled section heads, hairline columns, The Latest
list) carrying the owner's structure; signature: cards whose action opens under the byline while
neighbours' pictures grey. seed: none (pinned): "take heavy inspo from this:
https://mobbin.com/apps/the-new-yorker-web-… try to make it a bit techier though".

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
