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
