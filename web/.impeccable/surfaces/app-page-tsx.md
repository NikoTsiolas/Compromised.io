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

OWN-WORLD: White ground and near-black ink; hairline rules (`--c-rule`) instead of boxes; one
ink ramp (four steps from rule grey to ink) for every count, on the globe's dots and the
calendar's days alike; days before tracking drawn as hollow outlines, never filled; muted red
only where a claim or live state appears. Instrument titles in 15px bold sans, one plain
sentence beneath in ink-2, figures and dates in monospace.

STORY: The visitor reads three sentences ("Where the hit organisations are based", "Incidents
recorded each day", "Flaws attackers are using, by month"), sees the busiest place and day,
opens the globe or a day, and lands on an incident's page. They believe the figures because the
page says what is not known (incidents not placed, days not tracked yet).

FIRST VIEWPORT: Header with "Incidents" and "Feed". Then a band of three equal columns on a
hairline: Globe (canvas 220px, the place list's top three beneath with counts, "Open the map"
button), Calendar (13 weeks of day squares with flat / standing switch, the tracking caption),
Exploited flaws chart. On a 1440px screen the first row of incident cards begins at the fold.
Primary action: "Open the map" (globe) and choosing a day.

FORM: Instrument band over a card grid; position 1 on my ordered list. Signature move: choosing a place turns the globe to it, slowly, and
lists its incidents beside it; the calendar stands up into bars on request.
seed: 35a96cfa1b5607f8 (the roll printed no separate SEED REFERENCE line; these are the first 16
hex of the key it printed)

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
