# Email alerts (phase 2)

- 2026-11-26: Niko asked for email alerts: a reader ticks the companies they use and is emailed when one is compromised. The brief had ruled out registration; agreed as phase 2, built after Niko signs off the feed, with the database designed for it from the start.
- 2026-11-26: Mechanics agreed: no accounts or passwords. Enter an email, tick companies, confirm through an emailed link, manage or unsubscribe through a private link in every message.
- 2026-11-26: Sent through Resend, one email per incident, for confirmed or credibly reported events only. Never for unverified attacker claims. A daily digest may follow.
- 2026-11-26: The picker starts with about 150 widely used services, using Simple Icons logos where they exist and lettermarks otherwise, plus free text. Niko will supply logos the open set lacks.
- 2026-12-01: Superseded in part: the owner decided on accounts (Product and audience, "Rethink from first principles"), so alerts will hang off an account and its My services rather than a separate emailed list. What alerts still need is listed in Stack and hosting, "Accounts as built", "Left room for".
- 2026-12-02: Superseded: Niko moved email into version 1 (Product and audience, "Novelty and layout grilling"). Built on branch `claude/email-and-teams-42619a` as an alert when a service on the reader's list is hit and a weekly digest (Mondays), both off until the reader turns them on. The rule, one setting (`ALERT_LEVELS`): an alert at once only when the incident's verdict is Act now or Worth checking; everything else, an incident without a verdict included, waits for the digest. One alert per account per incident, again only if the verdict rises. Contract and email texts: `docs/api-email-and-teams.md`; record: Stack and hosting, "Email and teams as built". The 2026-11-26 entries above (no accounts, confirmed-only, daily digest) no longer describe the design.

Related: [Feed scope and sources](feed-scope-and-sources.md).
- 2026-12-02: Niko confirmed the rule above (Act now / Worth checking at once, the rest weekly) and that it governs team chat posts too. Everything is free at launch.
