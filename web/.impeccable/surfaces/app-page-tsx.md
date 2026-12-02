---
version: 1
slug: "app-page-tsx"
primary_target: "app/page.tsx"
related_targets: []
---

# Home, the first page (`/`), and the site's shell

Scope: the shell every page shares (a left menu, the lockup centred at the top, search) and the
first page (issue #23, replacing the three-column incident log of #18/#19); the incident page,
Everything, the themes and Trends share the shell and the first page's cards. Mode: Read (a reader
comes to understand whether something they use was hit). Code-led: a Read surface; no comps.

Audience and job: an ordinary person, a tech employee who is not security-savvy, and a security
person who wants it digestible and shareable. Every post answers, in order: what happened, who
is affected, how sure we are, what to do. Success: within seconds a reader sees the most serious
recent incident, the latest ones beside it, and rows by theme, and can open one.

Constraints: the owner's words, 2026-12-01: "more of a newsletter feed sort of thing", "beautiful
posts, dynamic, modern, and using the whole screen", "the menu on the left hand side similar to
how Perplexity has theirs", "the Compromised logo in the top middle", must not "look too much
like Security Affairs". No globe, calendar or charts here (Trends). Helvetica Neue system stack,
monospace only for times, counts and identifiers; red only for attacker claims and failures (a
step darker on the warm ground); colour undecided (neutral ink, the teal count ramp on Trends
only; the owner chooses from docs/design/checkpoint/palette-options.png; the warm ground is for
sign-off screenshots only); no box where spacing can separate, one list treatment, two control
styles (choice and command), no kicker above a heading, no caption repeating its heading, every
widget with a one-line purpose; no glow, gradient wash, decorative dots or uppercase mono labels
(the featured fade is a legibility shade only). The system is recorded in DESIGN.md.

## Direction contract

THESIS: A calm feed that answers four plain questions per incident, not a security news front
page: one featured incident told large, the latest beside it, then rows by what a reader should
do. It refuses the security-news default of a dense headline wall with category tags and tickers.

OWN-WORLD: White (or warm) ground, ink #111111, one surface grey for the menu's ground and what is
held; the owner's lockup centred. Pictures with 16px corners; the featured headline in white over
the picture's lower third on a soft dark fade; small rows as a thumbnail plus two lines; cards as
picture, kind, headline, one line, date, no frame. Words in ink, metadata in ink-3.

STORY: The reader sees the featured incident and knows what happened, who it touches and how
sure that is; scans Latest; follows a theme row (Affects services people use most, Update now,
Being exploited); opens an incident and acts on it.

FIRST VIEWPORT: Left menu 240px (Home, Everything, themes, My services, Trends, Terminology,
About; Sign in at its foot). Top: the lockup centred, search at the right. Content: the featured
incident (about 62% of the content width, 16:10) with its kind and headline over the picture's
foot, its evidence line under it; Latest beside it as five thumbnail rows; a hairline; the first
theme row's title, purpose line and previous/next. Phones: the lockup and search at top, the
featured post full width, Latest, rows that swipe; a bottom bar.

FORM: Essos's blog composition in Perplexity Discover's shell; signature: theme rows that page by
three with previous/next. seed: none (pinned): "we should have the menu on the left hand side
similar to how Perplexity has theirs"; "the Compromised logo in the top middle"; the reference
image's featured post, Latest list and rows of cards.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
