# Restyle progress: Home's look on every page (branch `claude/home-quartz`)

Kept by the rebuild session (Claude Opus), as the lead asked on 2026-12-03, night, so the work
can be picked up by any session. Dated; each entry names the commit it was true at.

## 2026-12-03, night

Done and pushed, each with the full e2e suite passing (it runs the production build first):

| Step | Commit | What changed |
|---|---|---|
| 1. Shared shell | `1d828e0` | Home's top bar on every page; the menu icon opens the site's menu as a sheet on every width; no left menu and no bottom bar; Back beside the menu icon; footer with the theme switch; off-white ground, ink and greys, Hanken Grotesk and Inter loaded once. Bottom tab bar, left menu and header search field removed as unused. |
| 2. Incident page | `2788f52` | Header as Home's lead story: verdict pill, headline, the verdict's plain sentence, who was hit, the first step's short label as the dark button, Watch and Share; picture beside it. How sure and where in a band between hairlines. Steps as a plain list. |
| 3. Everything and themes | `98eedc6` | Home's three-across cards; every verdict tag is Home's dark pill. |
| 4. My services and the picker | `f7514f8` | One picker (`components/services/pick-grid.tsx`) for Home's side sheet and `/services`. |
| 5, 6. Other pages | `9668e82`, `22d0a59` | Home's heading weight everywhere, 6px corners, no grey or boxed groups (lookup, teams, kinds of data, a post's details). In the picker a company with no logo shows its name, never an empty disc or a letter. |
| Owner's ask: wider | `6d12aa8`, `9b0b664` | Side margins 16px on phones, 24 from 640, 48 from 1024, 56 from 1280; box capped at 1440 and centred (content was 1220px, about 110px margins at 1440). Incident, Home lead and Latest pictures take more of the row at 1.91:1, shown whole within 10% of their own shape, else centre-cropped. Lead's three notes done: What was involved a ruled list; gauge and globe on the header's columns; reactions one style. Header and band two equal columns at 1024, 5:7 from 1280; picture above What to do below 1024. |

| Narrow phones | `f8c8295` | The dark button may wrap below 640px ("Choose your services" ran 8px past a 195px screen on CI's fonts). CI green from here. |
| Pictures appear late | this commit | Found by the lead on the dev server: pictures grey or half-faded seconds after the text. Cause, measured on a production build: each picture stayed invisible (opacity 0) until script marked it loaded, 0.6 to 1.1s after its bytes had arrived (Home at 1440: arrived by 2.0s, shown at 3.1s; incident page: arrived 0.56s, shown 1.2s); and Home's three "Also this week" pictures and the first cards were lazy-loaded though on the first screen. Fix: a picture shows as its bytes arrive (no script gate, no fade); first-screen pictures are requested with the page. After, production build, time to the largest picture painted: incident page 0.19s at 1440; My services 0.14s (1440) and 0.41s (390); Home 0.63s warm, 0.92s cold (1440) and 0.64s / 1.22s (390). Home's pictures cannot start before its stories stream from the API (requested at about 0.38s): that wait is the data, not the pictures. The dev server adds compile and slow hydration on top; the gate removed was what made that delay visible. |

Contrast (WCAG, on the off-white `#f8f7f5`): summary grey `#5f6673` 5.40:1; meta grey taken
from Home's `#6b7280` (4.13:1 on the picture ground, a fail) to `#626874` (5.23:1 on the ground,
4.79:1 on the picture ground). Dark: `#b4b9c2` 9.59:1, `#9aa0aa` 7.18:1. `web/scripts/contrast.mjs`
passes.

Captures at 1440 and 390: `.scratch/v1/home-quartz/pages/` (not committed).

Not done or not checked:
- Pages not captured, and what checking them needs:
  - The signed-in account view (`/my-services` signed in): a session on the preview database.
    Sign in at `/sign-in` with a test address, open the link from the development mail sink
    (as `web/e2e/sign-in.ts` does), add two or three services, then capture at 1440 and 390.
  - A team's own page (`/teams/<id>`): the same signed-in session, then make a team at `/teams`
    and add a tool and a recipient.
  - A live shared link (`/s/<token>`): a signed-in reader shares an incident from its Share
    control, which makes the token; open that address in a fresh browser.
  The e2e suite covers how these pages work (account.spec, teams.spec, share.spec), not how they
  look.
- `/home-classic` (the Home before concept A) still exists. Its own comment says to delete it once
  the owner picked; deleting it also removes its specs, so it waits for the lead's word.
- Trends keeps its layout (calendar, globe, chart), restyled only through the shared tokens.
- Dark theme: the verdict pill is ink on an ink ground, kept visible with a faint white ring.

## 2026-12-04: follow-ups on `claude/design-followups` (from `origin/mvp` at `e0ff34c`)

1. Picture faults (`ac580f0`, `a3f5884`, CI green): pictures show as they arrive and first-screen
   ones load with the page; "whole" pictures fill their frame (the frame takes the picture's shape
   between 1.5:1 and 2.1:1, beyond that a centre crop), never small inside bands.
2. Bencho components (this commit). Taken, each for a moment where a reader acts:
   - `copy-field`: the copy icon's pages merge into a drawn check on Copy link (incident page and
     share panel) and Copy a plain summary. Its sheen through the text was dropped.
   - The handled stamp (already adapted from `stamp` for Home): lands beside "All done" when the
     reader marks the last step of an incident; ticks saved from an earlier visit show it still.
     It replaces the tracker's dot spray, so the finish is one gesture.
   - The rolling number (already adapted from `rolling-counter`): "N people have done this" rolls
     when the real count changes.
   Rejected:
   - `load-cards`: skeletons easing out of a blur; blur is banned and it leaves content pale.
   - `filter-chips`: the picker's marks already toggle with a ring and a tick; chips would be a
     second picker style.
   - `expand-card`: a row opening into its incident; the picture already travels into the incident
     page with a view transition (MediaMorph), and a second mechanism would compete with it.
   - `check-key` on the incident's steps: the tracker's circles already tick with the same motion
     language; Home's next step keeps `check-key`.
3. UX pass (this commit), walked at 390 (touch) and 1440 on Home, an incident, Everything,
   My services, the picker, search, Trends, sign-in and teams:
   - "Pick your services" did nothing until Home's script was ready: it is now a link to the
     picker's page, which Home turns into its side sheet once it listens (a test covers it
     without script).
   - Tap targets on touch screens: the top bar's icons and Back, the hairline and dark buttons,
     Everything's and search's choices and the Latest rows' dark button are 44px tall; the
     action links under stories, the strip's Add and Search for more, View all and the footer's
     links get a 44px invisible tap area (`.tap`, app/globals.css) without moving anything.
     Remaining under 44px: inline links inside running text and the term explanations (inline,
     WCAG's exception), the theme switch (40px), the sources list rows (32px, 12px apart).
   - Focus: visible (2px ink outline) on every control, in reading order, on Home and the
     incident page. On Home a keyboard passes the strip's ten Add buttons before the lead story;
     left as is (the strip is first on the page by design).
   - Dark theme checked by eye on Home and the incident page: readable, the globe's light dots
     show. A "Document hidden" view-transition error seen in the dev overlay came from the
     preview pane being hidden, not from the site.
   - Not found: anything unreachable now that the bottom bar is gone (every place is in the menu;
     My services also from the account icon when signed in).
   Not done: the signed-in journeys (returning reader, sharing with a name) were walked only by
   the e2e suite, not by eye.
4. After the lead's checks on Niko's data (this commit):
   - Home's lead and Latest pictures no longer stretch to a taller text column beside them (an
     empty band hung under BRED's picture). Measured at 768, 800, 900, 1024 and 1440: 0px below
     each picture on Home; the incident page's 26px is the picture's credit line. An e2e test
     covers 768 to 1440 and fails without the fix (a 194px band at 1440).
   - Copying refused (an embedded browser that never answers the clipboard): Copy a plain summary
     and both Copy link buttons now wait at most 1.5s, try the older copy, and if both are refused
     say "Copying is blocked in this browser" and show the text selected for copying by hand.
     Allowed, the summary button reads "Copied" with the drawn check. Seen by eye in this app's
     embedded browser (refused) and covered by a test in Chromium with clipboard access (allowed).
   - How the handled stamp was verified: only on the preview database (`compromised_preview`)
     signed out, where ticks are kept in the browser and add no count, and by the e2e suite's own
     test database; never on Niko's own database.
