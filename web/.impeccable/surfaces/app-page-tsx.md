---
version: 1
slug: "app-page-tsx"
primary_target: "app/page.tsx"
related_targets: []
---

# Incident log, the first page (`/`)

Scope: the page at `/` (issue #18), replacing Featured. Mode: Operate (a reader scans and picks;
the page is a working log, not an article). Code-led: an Operate surface; no comps.

Audience and job: an ordinary, non-technical visitor checking what has been hit lately and
whether anything near them is involved. Success: within seconds they can say what each of the
three instruments shows, open one, and pick an incident.

Constraints: white ground, Helvetica Neue system stack, monospace only for times, dates, counts
and identifiers; muted red only for attacker claims and live state; light default, dark behind
the toggle; motion from `--motion-*` tokens; no glow, bloom, blur halos, pulsing, radar pings,
gradient washes, emoji or sparkle. No kicker above headings.

Decisions made on the owner's behalf (he was away; Impeccable's decision round was answered by
the building session, recorded here): the surface-scope roll dealt structures 5 (a horizontal
rail of three panels at every width), 2 (globe-led split) and 1 (three-up instrument band over
the card grid). Locked: 1, because it is the owner's own description ("the features I displayed
above intuitively, then below it the incidents are the images, with the descriptions below");
from 5 it keeps one idea: below 640px the band becomes a stack, never a sideways scroller.

## Direction contract

THESIS: The first page is an instrument panel for incidents, not a front page. It refuses the
news default of a lead story with a big headline: no publisher headline leads anywhere; three
read-at-a-glance instruments come first, then incidents named for what happened.

OWN-WORLD: White ground and near-black ink; hairline rules (`--c-rule`), and for the cards and widgets 16px-rounded hairline frames (the reference's rounded cards, without its dark slab, shadows or engagement counts); one
ink ramp (four steps from rule grey to ink) for every count, on the globe's dots and the
calendar's days alike; days before tracking drawn as hollow outlines, never filled; muted red
only where a claim or live state appears. Instrument titles in 15px bold sans, one plain
sentence beneath in ink-2, figures and dates in monospace.

STORY: The visitor reads three sentences ("Where the hit organisations are based", "Incidents
recorded each day", "Flaws attackers are using, by month"), sees the busiest place and day,
opens the globe or a day, and lands on an incident's page. They believe the figures because the
page says what is not known (incidents not placed, days not tracked yet).

FIRST VIEWPORT: (Revised 2026-11-28 after the owner's Higgsfield reference.) Header with
"Incidents", "Feed" and "Lookup". Desktop: a centre column (680px) headed "Latest incidents" with
pill filters (All, Watching) and a round search button, then large image-first cards: a header
line (logo or lettermark avatar, the incident's name, when it last changed, Watch at the right),
a 16:9 picture, what happened, how, the trust line, a quiet action row (outlets, Details, Share).
Beside it a 340px rail of three rounded widget cards: the globe (220px, top three places, "Open
the map"), the calendar (flat / standing switch, tracking caption, the chosen day's incidents),
the exploited-flaws chart. Both the first card and the globe sit in the first 900px. Phones and
tablets: the three widgets first, then the column. Primary actions: "Open the map", choosing a
day, a card's name.

FORM: Instrument band over a card grid (position 1 on my ordered list), revised on the owner's reference into a card column with the instruments as a rail on desktop and a band above on smaller screens. Signature move: choosing a place turns the globe to it, slowly, and
lists its incidents beside it; the calendar stands up into bars on request.
seed: 91a9ff454ff2d5aa

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
