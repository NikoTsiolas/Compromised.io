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
news default of a lead story with a big headline: no publisher headline names an incident or
leads the page; three read-at-a-glance instruments sit beside the posts, and each incident is
named for what happened, with each report's headline shown only as that report's title on the
card (#19).

OWN-WORLD: White ground and the mark's #111111 ink, one grey surface #F4F4F3 for anything held
or pressed, and red #D92727 for attacker claims, live state and failing sources only; the calendar's days in one teal ramp, with days
before tracking drawn as small faint squares inside their cells and quiet days as a grey fill; the globe's dots in the ramp's third step, sized by count, over an ink-dotted world; hairline rules (`--c-rule`); posts as unframed all-picture cards (Bencho's Cover player, dark
frosted controls), widgets in 16px-rounded hairline frames; no shadows or engagement counts. State in words, never in square glyphs. Instrument titles in
15-16px bold sans, one plain sentence beneath in ink-2, figures and times in monospace.

STORY: The visitor reads three sentences ("Where the organisations hit are based", "Incidents
each day", "Flaws attackers are using"), sees the busiest place and day,
opens the globe or a day, and lands on an incident's page. They believe the figures because the
page says what is not known (incidents not placed, days not tracked yet).

FIRST VIEWPORT: (Revised 2026-12-01 to what ships after #19.) Masthead: the owner's lockup left;
Incidents, Lookup, How we score centred (the current one underlined); a tinted Search pill and
the theme switch right; no rule, status or tagline. Desktop, three columns that hold in view
while the posts scroll: left (220-240px) a sidebar that sifts (the kinds of incident, Research
and Trending in place, Watching, Companies hit most, Sources); centre the page title with one
line of fact, then the calendar (unframed, a year across the column), the heading and the posts
as cards; right (300-340px) the globe (dots chosen in place), the exploited-flaws chart and
Recently exploited. Each instrument says what it counts. Phones: masthead, title, calendar, the
first three posts, the globe and the chart, the rest, then the companies and sources; below
1024px the kinds are a pill row under the heading. Primary actions: a post's name, stepping its
reports, choosing a day or a place, "Open the map".

FORM: Instrument band over a card grid (position 1 on my ordered list), revised on the owner's reference into a card column with the instruments as a rail on desktop and a band above on smaller screens. Signature move: choosing a place turns the globe to it, slowly, and
lists its incidents beside it; the calendar stands up into bars on request.
seed:91a9ff454ff2d5aa

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
