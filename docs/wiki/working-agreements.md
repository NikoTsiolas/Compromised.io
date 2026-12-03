# Working agreements

- 2026-11-26: Niko asked for Fable to plan and Opus subagents to execute features. Claude (Fable) acts as chief of staff: writes the spec and tickets, delegates each ticket to an Opus subagent, reviews results and keeps this wiki.
- 2026-11-26: Process: spec and tickets are published as GitHub issues on `NikoTsiolas/Compromised.io` with the `ready-for-agent` label; tickets are implemented test-first on one integration branch, each in its own worktree.
- 2026-11-26: Niko dictates his answers by voice; transcripts can be garbled. Confirm anything ambiguous instead of guessing.
- 2026-11-26: When Niko says "your call", he wants a researched recommendation with reasons, then a decision, not a menu.
- 2026-11-26: Niko's own jobs: buy the domain in Cloudflare; create the Anthropic API key; later a Resend account; supply missing logos.
- 2026-11-26: Research notes and captured feed samples for subagents live outside the repo in a `research/` folder in the project's Claude data directory on Niko's machine (not in the repository).

## Open questions on 2026-11-26
- What the "Impeccable" library is. (Answered 2026-11-28: the Impeccable design skill, installed in the project.)
- Whether monospace for timestamps and identifiers matches what Niko said.
- Whether the MSRC feed carries severity. (Answered 2026-11-26: it does not; see Feed scope and sources.)
- Whether Niko holds a Bencho Pro licence.
- Which Postgres version Railway provisions.

## Later on 2026-11-26
- Niko said the project is public and open source. On this date the GitHub repository's visibility was still private and it had no licence file; which licence, and when to switch visibility, were not yet decided.
- Niko confirmed he holds Bencho Pro and has the Bencho connector attached; Pro blocks may be used. This answers the open question above.
- Mistake recorded: Claude committed an agent worktree folder as an embedded repository (`9ef7e61`) and removed it in the next commit (`c7f92ed`), adding `.claude/` to `.gitignore`.
- 2026-11-26: Niko chose the MIT licence. A LICENSE file was added on `mvp` with the copyright line "2026 Niko Tsiolas", a name taken from his GitHub handle and not confirmed by him. Repository visibility was still private.
- 2026-11-28: Niko approved changing the tagline to "The internet's incident log" (it replaced "Know what's been compromised"). The change was passed to the session building issue #18.
- 2026-11-28: CI on `mvp` turned red at `4b69802` although that commit changed only wiki text. Cause, confirmed from the CI log: a browser test (`new-events.spec.ts`) compared a fixture story dated 26 November with the real current time and stopped passing two days later. The lookup-page branch fixed the test at `002c4fe`. Lesson recorded: tests must not depend on the wall clock.
- 2026-11-28: Answered: Railway's PostgreSQL template provisions version 18 (see "Stack and hosting", "Hardening and deployment as built").
- 2026-12-02: Lesson recorded (email-and-teams session): two Python test runs against the same `TEST_DATABASE_URL` at once (one left running in the background) deadlocked and failed each other's fixtures, because every suite truncates shared tables. Run one suite at a time per test database, or give each run its own database (`createdb compromised_test_<name>`).

## Figma before layouts, and issue tracking for version 1, 2026-12-02
- 2026-12-02: Niko said twice that page layouts are to be mocked in Figma and picked by him before they are implemented ("once again use figma first, then implement"), after rejecting two built incident-page layouts that day. Claude's reading of the scope: layout and new-screen work waits for a pick; API work, bug fixes and already-chosen colour proceed.
- 2026-12-02: Niko repeated "plan with fable and execute with concurrent opus agents". That day's version 1 scope was opened as issues #26 (incident substance API), #27 (email and teams API), #28 (Figma mocks), #29 (implement the picked layouts, blocked by #28) and #30 (what only Niko can do before launch). Issues #18, #19, #20, #22, #23 and #24 were closed as merged.
- Friction seen that day: sessions ended their turn while a test or CI run was still going, so nothing drove the work until Claude nudged them; a session's push to `mvp` was refused by its permission check and Claude pushed only after Niko said so; follow-up messages to a busy session queue unread; the preview server on port 3001 is stopped between turns and a stale copy once held the port.

## The version 1 API joined into mvp, 2026-12-02
- 2026-12-02: Issues #26 (incident substance, `claude/incident-substance-7bcc39@27ec270`) and #27 (email and teams, `claude/email-and-teams-42619a@66382dd`) were reported finished. Niko chose to have them tested together before merging ("Test together first"). An Opus subagent merged both onto `claude/join-api-v1`; as of `NikoTsiolas/Compromised.io@46dddf8` CI was green, 898 API tests and 150 browser tests passed (2 skipped), and migrations 017 to 021 applied to an empty database and to one at 016.
- Found in the join: substance's privacy test matched `mail_outbox.recipient_id` as an "ip" column; the test was narrowed to whole-word `ip`. Five new tests (`api/tests/notify/test_verdict_seam.py`) show alerts reading verdicts the substance pipeline writes, the rule floor holding, and a verdict rise sending one further alert.
- Niko approved the merge ("Yes, merge it"); `mvp` was fast-forwarded from `353f35b` to `46dddf8` and his local database migrated to 021.
- Not verified on that date: Slack/Teams posts and team digests on pipeline-written verdicts; any real email, webhook or model call; the per-account invitation limit is in memory only; confirming an invitation can exceed the 10-team cap; the two halves order "No action needed" and "Not enough known yet" differently.
- Claude's observations on the first D1 incident page (`claude/v1-layouts@0aa4bb0`, not merged on that date), told to Niko: 27 of 43 "Act now" verdicts on local data were CISA exploited-flaw entries, and a WhatsApp flaw produced the step "Update Android" because the product was recorded as Android.
- New production secrets from #27: `LINK_SIGNING_KEY` and `WEBHOOK_ENCRYPTION_KEYS`; production refuses to start without them.

## The overnight run, 2026-12-02 to 2026-12-03
- 2026-12-02: Before sleeping Niko asked: "going to sleep improve until the morning. audit for vibecoded looks, improvements, visual and UX user experience. create personalities of who will be using and audit when done implementing… create hooks and update the md for fable planning and opus execution". Claude ran the night as lead; nothing but docs went into `mvp`.
- `CLAUDE.md` was added at `NikoTsiolas/Compromised.io@79ba6b2` (who plans, who executes, the rules for executing sessions, design and trust rules). Reader personas and a 39-item checklist were added at `490be50` (`docs/wiki/personas.md`), drafted by an agent and not reviewed by Niko.
- Hooks were built and tested on `claude/agent-hooks@853eadc` (101 scripted cases pass) and deliberately not installed overnight: the push guard blocks every shell command if its script fails, and no live session had exercised it. They need `.claude/settings.json` and `.claude/hooks/` tracked in git.
- Audits (agents, read-only, findings outside the repo in `.scratch/audits/`): a baseline of untouched routes on `79ba6b2` (36 findings, 5 blocking); round 1 phone and desktop persona audits of `claude/v1-layouts@2622735` (30 and 33 findings); round 2 on the incident page at `0500d7d`; round 3 recheck at `2f0521d`; round 4 on `69e072c`.
- The round 1 desktop audit's main result was about content: 23 substance faults (verdicts asserting what no source said, headline fragments as product names, commentary given verdicts, wrong merges matching the wrong service). Claude set the governing rule in the brief on this date: a verdict reason, a step or a service match may only state what a stored source states; otherwise "Not enough known yet" and steps that name no product.
- Results on a copy of the local data, rules only (no model key): "Act now" went from 43 to 5; the five are CISA-listed exploited flaws in Outlook, Apple systems, WordPress, Synology DSM and Chromium. Branches: `claude/verdict-tightening@0ada45e`, `claude/content-quality@6b85dde`, `claude/regroup-rebuild@bbcacc8` (adds `pnpm db:rebuild-groups`, a dry run by default, which splits and joins stored groups; migrations 022 and 023; `GET /v1/incidents`; step `kind`), `claude/channel-name-fix@2a473a2`.
- As of `claude/v1-layouts@69e072c` (CI green; 84 commits and 217 files ahead of `mvp`; not merged on this date) the web side held every version 1 page plus all the branches above and `claude/v1-audit-fixes@437caaa`.
- Friction on this night: messages to a working session queue until its turn ends, so a "stop" and a "carry on" crossed and a second agent was started on work the first had already done (resolved by splitting pages); a subagent could not write its findings file and returned it as text; the machine's load average reached several hundred with parallel audits, making local test runs flaky; one session again ended a turn while a local run was still going.
- Left for Niko on 2026-12-03: whether to merge `claude/v1-layouts` into `mvp` and install the hooks; approving the step lists (all unreviewed, so production shows no guidance); running the group rebuild on his own database; whether the Trends calendar keeps the empty year; the Trends globe's continuous spin against "nothing looping"; "Scams and warnings" empty in the menu; the masked-address cookie on "Check your email" against the privacy page; whether Synology DSM stays "Act now".

## Version 1 merged into mvp, 2026-12-03
- 2026-12-03: The final overnight state was `claude/v1-layouts@e244849` (CI green). Claude restarted the preview on that commit after finding that two "faults" it had reported that morning (an unlit gauge, a pale tile) came from a stale preview server, not the code. Claude looked at `/events/134` at 1440 wide on that commit; the phone capture, the 1Password page and Home were sent to Niko unreviewed.
- 2026-12-03: Niko approved the merge ("Yes, merge it"). `mvp` was fast-forwarded from `32290c8` to `NikoTsiolas/Compromised.io@e244849` and pushed. His local database was backed up (`.scratch/db-backups/compromised-before-v1-2026-12-03.dump`, outside git), migrated from 021 to 023 (`022_verdict_ceiling`, `023_plain_words`) and reclassified (412 events).
- The group rebuild was run on his database as a dry run only on this date: it reported 4 incidents to split and 9 groups to join. Nothing was changed; `--apply` waits for his word.
- Not merged on this date: `claude/agent-hooks@853eadc`. Not verified: real email, Slack and Teams sends; anything using the model; real phones, Safari and VoiceOver.
- Lesson: after changing the commit a preview runs on, stop it, clear `web/.next` and start it again before judging a page; the API process does not reload.
