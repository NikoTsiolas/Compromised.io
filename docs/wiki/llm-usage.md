# LLM usage

- 2026-11-26: The brief left AI classification optional and Claude recommended rules only. Niko decided an LLM belongs in the MVP, mainly for a brief plain-language synopsis.
- 2026-11-26: One Claude Haiku call per event returns a structured result: category, affected organization, whether it is a real incident or commentary, and a one-to-two sentence plain-language summary shown with an "AI summary" label.
- 2026-11-26: Limits agreed:
  - The model sees only the headline and excerpt, marked as untrusted text. Its output is stored as plain text.
  - It never sets verification status or the confidence score.
  - Deterministic rules remain as the fallback when the API is unavailable.
  - An action line ("Update Windows now") appears only when a source states that action; CISA's required-action field is used for exploited flaws. Otherwise nothing is shown.
  - A daily cap (default 500 events, configurable) stops calls and falls back to rules.
- 2026-11-26: Niko creates the Anthropic API key and places it in the server environment himself.

Related: [Trust labels and score](trust-labels-and-score.md).

## Enrichment as built, 2026-11-26
Ticket #8, built by an Opus subagent on branch `claude/serene-goodall-c05998` (commit named in the merge):
- The model was Claude Haiku 5.5 (`claude-haiku-5-5`), called through the `anthropic` Python SDK with structured JSON output and effort `low`. It received one JSON object, headline and excerpt only, inside `<untrusted_feed_item>` tags with every `<` and `>` escaped, and a system prompt saying the wrapped text is data, not instructions.
- The reply had exactly six fields: category, affected organization, commentary flag, summary (at most 320 characters), action line (at most 160) and `action_quote`, the input's own words stating the action. Any other field, a wrong type, an unknown category or an over-long text rejected the whole reply. Markup was stripped; a summary carrying a link was rejected.
- Checks beyond the schema: an organization was kept only if the rules found none, the input named it and it was not a threat actor or reporter; an action line was kept only if its quote appeared in the input and it named no domain or email address; attacker-claim-only events never got an action line from the model.
- The model could change category and commentary flag; it never wrote verification status or score. Its output was stored in its own columns (`ai_*`, `summary`), so re-running the rules kept it.
- Action lines by rule: a record's metadata key `required_action` (the KEV adapter, #4, must fill it from `requiredAction`) gave the first sentence of that field, cut at a clause when longer than 160 characters. The real KEV entries on this date became "Apply mitigations in accordance with vendor instructions." It took precedence over the model's line.
- Failure handling: an outage, timeout or rate limit left the event on rules (`enrichment: "rules"`) and ended that pass's enrichment; the next worker pass retried waiting events, newest first. A refusal or rejected reply counted as an attempt; after 3 the event stayed on rules. Every call, failed or not, counted against `ENRICHMENT_DAILY_CAP` (default 500, per UTC day).
- With no `ANTHROPIC_API_KEY` the worker logged "enrichment off" and ran on rules. No real API call was made while building it; tests used a fake client and a mock HTTP transport.
- `GET /v1/events` gained `summary`, `action_line` and `enrichment` ("ai" or "rules"). The bare page showed "AI summary: ..." and "Action: ..." as plain text, for #9 to restyle.

## General guidance and impact, 2026-12-02
Built on branch `claude/incident-substance-7bcc39` (not merged on this date). Reverses, as agreed on 2026-12-01 (Product and audience, "Rethink"), the rule that nothing is shown when no source states an action, in this form:
- "General guidance" comes from nine playbooks kept as data (`api/src/compromised/data/playbooks/*.toml`, one per situation), each step with its source (NCSC UK, CISA, US FTC). All are drafts (`reviewed = false`) until Niko approves them; the API and page say so.
- Rules choose the playbook and steps (event type, the data involved, who is affected, a few wording signals). This works with no key.
- With a key, Claude Haiku (`claude-haiku-5-5`) may only choose among and order those steps and fill two names (organisation, product), each found word for word in the source it read. It never writes advice. One call per incident, stored with the fingerprint of the rules' choice and redone only when that choice changes; calls share `ENRICHMENT_DAILY_CAP`. The page then labels the steps "AI-assisted general advice ... take it with a grain of salt and check it".
- A source's own advice (`source_advice`, the old action line with its record) is always shown first.
- The enrichment reply gains `data_types` and `audience`, each with a quote that must appear in the item; they only add to what the rules found. Attacker claims supply neither.

## The verdict, 2026-12-02 (round 2)
Same branch. Niko asked for one plain verdict per incident for a customer of the affected organisation ("Act now", "Worth checking", "No action needed", "Not enough known yet"), assessed by AI and labelled as AI wherever it shows.
- Rules first (`api/src/compromised/pipeline/verdict.py`), with no key: passwords, login details, cards or bank details evidenced give "Act now" and that floor; ID numbers or health information "Worth checking" and that floor; other personal data "Worth checking"; an exploited flaw "Act now" with a "Worth checking" floor; the company saying no customer data was involved "No action needed"; otherwise, or for an attacker's claim alone, "Not enough known yet".
- With a key, Claude Haiku proposes the level and one sentence from up to three wrapped, untrusted headlines and excerpts plus our impact summary. Refused if below the floor, "No action needed" without a source saying no customer data was involved, over 200 characters, carrying a link, or addressing the reader ("you"). Not asked when the sources say nothing about what was involved. Stored once per incident with a fingerprint of the evidence; redone when it changes; shares `ENRICHMENT_DAILY_CAP`.
- It never touches trust status or the confidence score. Table `event_verdicts` is what the email-and-teams branch reads.

## Verdict tightening, 2026-12-02
Niko approved ("Yes, fix both"): "Act now" fired for 43 incidents on his data, most of them CISA catalog entries for software ordinary people never touch, and Act now also sends email and team alerts.
- A flaw is "Act now" only when attackers are confirmed to be using it and it is in something on the catalog's "people use" list; otherwise "Worth checking", worded for the IT teams who run it, and its steps lead with "At work, tell your IT team" (playbook `workplace-software`). Suspected exploitation, or "zero-day" alone, is not confirmation.
- The model may propose a level for such a flaw but never above "Worth checking" (a ceiling, stored beside the floor). The floor for passwords, cards and bank details is unchanged.
- On a reclassified copy of local data, with no key: Act now 43 to 3, Worth checking 27 to 67, Not enough known yet 228 (unchanged), No action needed 0.
