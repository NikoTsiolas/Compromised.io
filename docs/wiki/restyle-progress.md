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
| Owner's ask: wider | `6d12aa8`, next commit | Side margins 16px on phones, 24 from 640, 48 from 1024, 56 from 1280; box capped at 1440 and centred (content was 1220px, about 110px margins at 1440). Incident, Home lead and Latest pictures take more of the row at 1.91:1, shown whole within 10% of their own shape, else centre-cropped. Lead's three notes done: What was involved a ruled list; gauge and globe on the header's columns; reactions one style. Header and band two equal columns at 1024, 5:7 from 1280; picture above What to do below 1024. |

Contrast (WCAG, on the off-white `#f8f7f5`): summary grey `#5f6673` 5.40:1; meta grey taken
from Home's `#6b7280` (4.13:1 on the picture ground, a fail) to `#626874` (5.23:1 on the ground,
4.79:1 on the picture ground). Dark: `#b4b9c2` 9.59:1, `#9aa0aa` 7.18:1. `web/scripts/contrast.mjs`
passes.

Captures at 1440 and 390: `.scratch/v1/home-quartz/pages/` (not committed).

Not done or not checked:
- The signed-in account view, a team's own page and the shared-link page for a live link were
  not captured (they need a signed-in session or a real link); the e2e suite covers their
  behaviour, not their look.
- `/home-classic` (the Home before concept A) still exists. Its own comment says to delete it once
  the owner picked; deleting it also removes its specs, so it waits for the lead's word.
- Trends keeps its layout (calendar, globe, chart), restyled only through the shared tokens.
- Dark theme: the verdict pill is ink on an ink ground, kept visible with a faint white ring.
