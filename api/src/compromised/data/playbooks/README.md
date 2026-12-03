# Playbooks: general guidance, one file per situation

Each file is the set of standard steps shown as "General guidance" on an incident whose sources do
not say what to do (and after the source's own advice when they do). They are drafts written by
Claude on 2026-12-02 from the primary guidance named on each step, for a non-technical reader.

**Every playbook is `reviewed = false` until Niko approves it.** To approve one: read it, change
anything, then set `reviewed = true`, `reviewer = "<your name>"` and `reviewed_on = "YYYY-MM-DD"`.
The API reports `reviewed` and `reviewer` with every incident that uses the file, and the page
says the steps are drafts until then.

Fields of a step:
- `title`: a short imperative. `detail`: one plain sentence. `why`: why it helps. `effort`: rough time.
- `when`: conditions that must all hold for the step to show (none: always). `unless`: none may hold.
  Conditions: `data:<kind>` (a kind of data the sources say was involved, from
  `pipeline/impact.py`), `data:personal` (any personal kind), `audience:<who>`,
  `customer_data:yes|no|not_stated`, `type:<event type>`, `exploited`, `has_product`,
  `has_victim`, `claim` (only an attacker says so). `exploited` means a source confirms
  attackers are using the flaw; a suspicion is not enough.
- `{organisation}` and `{product}` are filled with the names the sources give; when they give
  none they read "the company" and "the affected software".
- `kind`: `action` (the default, something to do) or `note` (something to know or not to do, shown
  without a tick box).
- `source_url` / `source_name`: the guidance the step is drawn from.

Which playbook an incident gets is decided in `pipeline/guidance.py` (`choose_playbook`), in this
order: payment cards; passwords or login details; other personal data; a flaw in software
(vulnerability, exploitation, patch, supply chain), `software-update` when it is in something on
the catalog's "people use" list and `workplace-software` (led by telling the IT team) otherwise ransomware or an attacker's claim; phishing
or scam campaign; source code or internal files only; a service outage; otherwise a company
attacked with nothing yet said about what was involved. The model, when it runs, may only choose
among and order these steps and fill the two names; it never writes advice.
