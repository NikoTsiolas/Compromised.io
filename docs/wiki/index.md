# Compromised wiki

A dated record of decisions and findings. Every claim carries its date; claims about code carry a commit. Nothing here describes "now": when something changes, add a new dated entry and mark the old one superseded.

## Product
- [Product and audience](product-and-audience.md): what Compromised is and who reads it.
- [Feed scope and sources](feed-scope-and-sources.md): what gets into the feed, which sources feed it, how often they are polled.
- [Trust labels and score](trust-labels-and-score.md): verification labels and the 0-100 confidence formula.
- [Email alerts (phase 2)](alerts-phase-2.md): the alert service, first planned for after the feed ships; moved into version 1 on 2026-12-02 with teams (contract: `docs/api-email-and-teams.md`).
- [Accounts and privacy](accounts-and-privacy.md): what an account keeps about a reader, for how long, what the privacy notice must say, and what the owner must set up (Resend, DNS).

## Engineering
- [Stack and hosting](stack-and-hosting.md): frameworks, database, deployment targets.
- [LLM usage](llm-usage.md): what Claude does in the pipeline and its limits.

## Design
- [Design direction](design-direction.md): look, type, wordmark, reference tools.
- [Personas](personas.md): six readers (drafted 2026-12-02 from the wiki, not yet reviewed by Niko), how to audit a built page as each, and a checklist of vibe-coded tells.

## Process
- [Handoff](handoff.md): where the work stood on the night of 2026-12-03 and how a new session continues it; start here if you are picking this up.
- [Working agreements](working-agreements.md): how Niko wants the work run, what is his to do, open questions.
