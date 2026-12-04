# Handoff: where the work stood on the night of 2026-12-03 (updated 2026-12-04)

Written by the lead session (Claude Fable) on 2026-12-03 at Niko's request: "make sure if we run out
of tokens there's a handoff that will be to another claude account". A new session, on any account,
can continue from this page and the repository. Everything here is dated; check it against git
before relying on it.

## Read first, in this order
1. `CLAUDE.md` (standing rules: who plans, who executes, design rules, trust rules).
2. This page.
3. The dated sections from 2026-12-03 at the end of `docs/wiki/design-direction.md` (the full story
   of the day's design work and Niko's words).
4. `docs/wiki/working-agreements.md` (merges, hooks, friction and lessons).
5. `docs/wiki/restyle-progress.md` on branch `claude/home-quartz` (per-page state, kept by the
   executing session; it may not exist yet if that session had not reached it).

## How Niko works
- He is not a developer and dictates by voice; read for intent. Write to him in plain words.
- The lead plans, briefs, reviews and keeps the wiki. Opus sessions (`claude-opus-5-5`) build, each
  on its own `claude/<topic>` branch. Nothing is merged into `mvp` without his word.
- He judges by looking. Show him a concept or a built page; do not describe one. When he gives a
  reference, copy its structure closely; do not reinterpret it. Check a page yourself before
  showing it, and say plainly what is weak.

## Update, 2026-12-04
On Niko's word ("Yes, merge it") `claude/home-quartz@f8c8295` was merged into `mvp` at `854f132`.
The new design is now on `mvp`; treat the `claude/home-quartz` entry below as merged, and skip
steps 1 to 4 of "What to do next" except for looking at the pages the lead did not check (phone
widths, dark theme, sign-in, teams, shared links, error pages) and the two open faults: pictures
slow to appear, and a small lead picture sitting inside a larger neutral frame.

## Overnight plan, night of 2026-12-04
Niko's words before sleeping: "work on getting this to mvp. primarily with the icons as well.
ensure we get the icons for all major companies into the app. find bencho components to implement,
and ensure we are optimizing user UX. do a handoff to another claude chat if we run out of tokens".
The lead read "getting this to mvp" as leave to merge these pieces into `mvp` during the night once
each is pushed, green in CI and looked at by the lead; anything else still waits for his word.
- `claude/logos-coverage` (session "Company logos through Brandfetch"): a logo for every major
  company and product; colour icons over monochrome marks; a check that reports gaps. It owns the
  logo component in `web/` and the catalog in `api/`.
- `claude/design-followups` (session "Home rebuild: art direction and motion"), in this order: two
  faults (pictures slow to appear; a small lead picture letterboxed in a larger frame), then Bencho
  components at the moments a reader acts, then a UX pass of the main journeys at 390 and 1440.
  It keeps `docs/wiki/restyle-progress.md` current.
To continue: read each branch's commits and that progress file, run the branch against
`compromised_preview`, look at the pages yourself at 1440 and 390, then merge what is green and
sound and record it in `docs/wiki/working-agreements.md`.

## Progress during the night of 2026-12-04
Merged into `mvp` (now `de91af9` plus docs): the picture fixes, the Bencho step and the UX pass
from `claude/design-followups`. Both follow-ups (frame height, refused copy) were merged at `5a5bad4`. Earlier text:
picture at about 800 wide, and the copy button showing nothing when the clipboard is refused.
`claude/logos-coverage` had not reported. See the dated entries at the end of
`docs/wiki/working-agreements.md`.

## State at the end of the night of 2026-12-04
All of the overnight plan is merged into `mvp` (`e779d66` plus docs): picture fixes, Bencho motion
at three actions, the UX pass, the frame-height and refused-copy fixes, and logo coverage. In
progress and not merged: `claude/picker-order` (the picker's first screen repeats three makers'
logos). Not done by anyone: walking the signed-in journeys by eye; seeing "Copied" by eye in a
browser that allows copying; reviewing the 586 logos one by one. `claude/comments-api` and
`claude/vibecode-guard` are as described below.

## State of the branches on 2026-12-03 (commits as of writing)
- `mvp@79718d6`: version 1 as merged that day, the agent hooks, the sign-in fix, the
  organisation-name fix, and docs. The site on `mvp` still has the old look.
- `claude/home-quartz@f8c8295` (CI green, not merged): the design Niko picked. Home built to
  Figma concept A (the Quartz web home as reference: plain top bar, a strip of the reader's
  services, a lead story, three stories, full-width "Latest" rows). As of that commit every page
  uses the same look, with the wider measure and the larger, uncropped top picture he asked for
  after saying "love this" of the incident page. The lead looked at the incident page, Home,
  Everything, Trends and My services live at 1440 on that commit; not looked at by the lead: phone
  widths, dark theme, sign-in, teams, shared links, error pages. Open check sent to the session:
  pictures were still grey five seconds after load on the dev server. Niko has not yet seen this
  commit.
- `claude/comments-api@2f07b46` (finished, CI green, not merged, not reviewed by the lead):
  signed-in, text-only comments held until approved. Not connected to any page.
- `claude/vibecode-guard@1455ef8` (finished, not merged): a hook and CI check for vibe-coded signs.
  Its colour rule still encodes a black-and-red scheme Niko later set aside; fix that rule to the
  current design before merging.
- Superseded, keep for history only: `claude/home-experience@f056932`,
  `claude/home-rebuild-5356b7@315000e` (a copy of The New Yorker he rejected).

## What to do next
1. See how far `claude/home-quartz` got (its commits, CI, `docs/wiki/restyle-progress.md`).
2. Run it and look at every page at 1440 and 390 before showing Niko anything. To run a branch
   without touching his data: check it out in a worktree, set `DATABASE_URL` to
   `postgresql:///compromised_preview`, and start the API and web on spare ports (the lead used
   8001 and 3001). After changing commit, stop the servers and delete `web/.next` first: a stale
   server once produced false faults.
3. Show him the incident page with the wider measure first, then the other pages.
4. On his word only: merge `claude/home-quartz` into `mvp`, then migrate and reclassify his local
   database if the branch added migrations.
5. Then, in his order of interest: connect comments to the pages; fix and merge the guard.

## Waiting on Niko
- Short plain headlines: on 2026-12-03 only 1 of 24 stories on Home had one stored; the rest showed
  publishers' headlines. Writing them is the model's job and needs the Anthropic key, which only he
  adds. This is the largest remaining difference between the concept and the built page.
- Approving the step lists (all unreviewed, so production shows no guidance).
- Launch steps in issue #30: domain, hosting, Resend and DNS, secrets, privacy notice, making the
  repository public.
- Smaller rulings left open that day: no bottom bar on phones; the theme switch only in the
  footer; whether "Scams and warnings" (#25) stays in the menu while empty; Ransomware.live links;
  six reactions or fewer; a Teams tab (needs a public address first).

## Things that are not in git
- Local databases: `compromised` is Niko's own data (migration 023, groups rebuilt on 2026-12-03);
  `compromised_preview` is the throwaway copy sessions use. Backups from 2026-12-03 are in
  `.scratch/db-backups/`.
- `.scratch/` in the main checkout: his reference images (`refs-2026-12-03/`), the picked Figma
  concept exports (`mocks/home-quartz-2026-12-03/`), build captures (`v1/home-quartz/`), audits.
- `.claude/launch.json` (preview configurations) and the Impeccable skill under `.claude/skills/`.
- The lead's memory notes live in the user's Claude folder on this machine, not in the repository;
  what matters from them is restated above under "How Niko works".

## Never
Push `mvp` without his word; commit a secret or `compromised-terminal-logo-pack.zip`; point a
session at the `compromised` database; invent incidents, counts or headlines; tell a reader they
are safe, exposed or compromised; deploy anything or make the repository public.
