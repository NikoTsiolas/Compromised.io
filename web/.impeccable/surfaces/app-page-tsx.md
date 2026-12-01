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
or pressed and for a picture's ground, and red #D92727 for attacker claims, live state and failing
sources only; the calendar's days in one teal ramp, with days before tracking drawn as small faint
squares inside their cells and quiet days as a grey fill; the globe's dots in the ramp's third
step, sized by count, over an ink-dotted world; hairline rules (`--c-rule`). Nothing is framed:
posts, the calendar and the overview stand unboxed, the overview's blocks parted by hairlines. A
post is words first in the page's ink (a 22px bold headline, one meta line, one sentence, the
evidence in words with each outlet a link), then its picture with nothing on it (a photo at 16px
corners, or the organisation's mark on a light band), then quiet text actions; no glass, shade,
score, shadow or engagement count. Two control styles: a choice (words, the chosen one underlined)
and a command (a hairline pill). State in words, never in square glyphs. Block titles in 15px bold
sans, at most one plain sentence beneath in ink-2, figures and times in 12px monospace.

STORY: The visitor reads three sentences ("Where the organisations hit are based", "Incidents
each day", "Flaws attackers are using"), sees the busiest place and day,
opens the globe or a day, and lands on an incident's page. They believe the figures because the
page says what is not known (incidents not placed, days not tracked yet).

FIRST VIEWPORT: (Revised 2026-12-01 to what ships after the first page's reduction,
docs/design/first-page-reduction.md.) Masthead: the owner's lockup left; Incidents, Lookup, How we
score centred (the current one underlined); a tinted Search pill and the theme switch right; no
rule, status or tagline. Desktop, three columns that hold in view while the posts scroll: left
(200-220px) a sidebar holding only the filters (View: Incidents, Vulnerabilities, Research;
Watching below a hairline; Type; Date; Organisation as a select; Sort: Latest, Trending), all kept
in the address; centre the page title with one line of fact and, once, the counting rule, then
the calendar (unframed, the flat year across the column, "Since 29 Oct · Fewer ▢▢▢▢ More"), the
heading and the posts; right (300-340px) one unframed overview parted by hairlines: the globe
(one fact line, dots chosen in place, "Open the map"), "Flaws attackers are using" with its date
basis, Companies hit most (race bars, a period choice, one sentence) and Sources (one state line,
failing first, three shown, "Show all N sources"). Phones: masthead, title, calendar, one row of
the views and Watching plus "Filters", the whole feed, then the overview. Primary actions: a
post's headline, its outlet links, choosing a day, a place or a filter, "Open the map".

FORM: Instrument band over a card grid (position 1 on my ordered list), revised on the owner's
reference into a feed column with the instruments as an unframed overview on desktop, and reduced
on 2026-12-01 to a sidebar of filters, a feed of word-first posts and the overview after the feed
on smaller screens. Signature move: choosing a place turns the globe to it, slowly, and narrows
the posts to it.
seed:91a9ff454ff2d5aa

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
