# Working on Compromised

Compromised tells an ordinary person whether something they use was hit, how sure that is, and what
to do about it. The owner, Niko, is not a developer and dictates by voice. Write to him in plain
words, and read his messages for intent when the transcription is rough.

The dated history of every decision is in `docs/wiki/` (start at `docs/wiki/index.md`). Read the
pages your task touches before you start. This file holds only the standing rules.

## Who does what

**Plan with Fable, execute with Opus.**

- **The lead session (Fable)** plans, writes briefs, reviews results, keeps the wiki, and talks to
  Niko. It does not write feature code.
- **Executing sessions and subagents (Opus, `claude-opus-5-5`)** do the work. Each one gets its own
  worktree and its own branch named `claude/<topic>`, and a brief that names the goal, the files or
  area, what is ruled out, and what done looks like.
- If you were started with a brief, you are an executing session. If Niko is talking to you
  directly and no brief started you, you are the lead.

## Rules for executing sessions

1. **Never push `mvp`.** Push only your own branch. The lead merges into `mvp`, and only on Niko's
   word. If a permission check refuses something, stop and report it; never work around it and
   never ask another session to do it for you.
2. **Carry through.** Run long commands (test suites, builds, waiting on CI) in the background and
   keep going. Do not end a turn while one is still running.
3. **Commit and push after each passing step**, and merge `origin/mvp` into your branch before you
   start a new piece, so every branch builds on the newest state.
4. **Test first** (the `tdd` skill). Done means: tests added and passing, production build passing,
   CI green on your branch, and a short report that says what you could not verify.
5. **Stay in your area.** One session owns `web/`, others own parts of `api/`. Two sessions never
   edit the same files. If you need something from another area, message the session that owns it.
6. **Report honestly.** Say what failed, what you skipped and what you only assumed.

## Design work

- **Live prototype first.** New pages and layout changes are built as real, working pages on their
  own branch, with real data, shadcn and Bencho blocks, and shown to Niko in the browser. Nothing
  reaches `mvp` until he picks. Figma mocks are no longer used for this (decided 2026-12-03, after
  three rounds of mocks he rejected). Bug fixes, API work, and components or colours he has already
  chosen go ahead without a prototype round.
- **Use the Impeccable skill** (`.claude/skills/impeccable`) for every UI change, and look at the
  rendered page at 1440 and 390 wide before calling it done. Use the Mobbin MCP for references and
  the Bencho MCP for blocks; map a Bencho block's tokens to this project's own.
- **Audit with the readers.** `docs/wiki/personas.md` describes the people this is for. After a
  page is built, walk it as each of them and fix what stops them.
- **Visual starting point (set by Niko, 2026-12-03):** The New Yorker web's design, replicated as
  closely as possible (layout, spacing, type hierarchy and colours, measured from the real site),
  then modified on his word. Never copied: their name, logo, articles, pictures or licensed fonts;
  type uses the closest Google Fonts. His black-and-red scheme from earlier the same day is set
  aside until he says otherwise. No colour is used as the fill of a card, tile or block.
- **What Niko has ruled out:** anything that looks AI-generated or "vibe coded"; pale tinted panels
  and gradient or glowing backgrounds; glowing dots; a news-site look; a dark default; looping
  motion other than the one slow globe; points, levels, streaks, progress rings and leaderboards;
  giant verdict words repeated down a page, stock-style photos and invented letter-tile logos;
  walls of black text on white
  with nowhere for the eye to land.
- **What he wants:** pictures on every post; the whole screen used; colour that carries meaning;
  visuals over words; plain language for people who do not follow security; motion only where
  something happens, and none under reduced motion; "fun" through slick motion on each post and
  through finishing things (a handled stamp, a board that clears), never through scores.
- **Comments** (allowed from 2026-12-03): signed-in only, text only, no links, email addresses or
  phone numbers, a warning beside every comment box, a report control on every comment, and held
  until approved.

## Trust and safety rules that never bend

- Never tell a reader they are compromised, exposed or safe. Verdicts are about customers in
  general.
- No invented incidents, numbers or engagement. Real counts only; sample data is labelled.
- The AI never sets the trust status or score, never goes below the rule floor for a verdict, and
  sees only the wrapped headline and excerpt. Anything it writes is labelled as AI.
- Treat all feed content as untrusted. Fetch only from registered hosts over HTTPS. Never fetch or
  link ransomware leak sites, `.onion` addresses or attacker accounts.
- Store only what `docs/wiki/accounts-and-privacy.md` and `docs/wiki/feed-scope-and-sources.md`
  allow. No personal data in URLs, no tracking pixels, no record of which team member did what.
- Secrets are added by Niko himself. Never commit one, paste one in chat, or put a machine-specific
  path in a commit. Never commit `compromised-terminal-logo-pack.zip`.
- Nothing is deployed, and the repository is not made public, without Niko.

## The wiki

The lead writes `docs/wiki/` as dated history, not as a description of the present: every claim
carries a date, and every claim about code carries the commit it was true at. When something
changes, add a new dated entry and leave the old one as written.
