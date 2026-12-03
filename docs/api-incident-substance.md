# API contract: what makes an incident page worth opening (2026-12-02)

Branch `claude/incident-substance-7bcc39`, from `mvp` at `9d53c84`. Written before the code, for
the design session to build against, and updated to what was built (changes since the first
version are marked "Changed"). Everything here is additive to `mvp`: no existing field changes
meaning or disappears.

Round 2 (2026-12-02, Niko's answers relayed by the coordinating session): likes are replaced by
reactions (section 6), and every incident gains a verdict (section 9), tickable steps with
remembered progress (section 10), a setting that keeps unreviewed playbooks out of production
(section 3), an optional display name on the account and share links that can carry it
(section 11). Email alerts and teams are built in another branch (`email-and-teams`), which reads
the verdict from table `event_verdicts`.

Conventions: times are UTC ISO 8601 with `Z`; every new object field is always present (null when
there is nothing), every new list is always present (empty when there is nothing).

## 1. On every event (list, search, trending, lookup, curated feed, detail)

| Field | Type | Meaning |
|---|---|---|
| `views` | int | Real page views, counted by `POST /v1/events/{id}/view` (below). Starts at 0. |
| `reactions` | object | Changed (replaces `likes`): count per reaction kind, every kind always present, e.g. `{"useful": 3, "not_useful": 0, "thanks": 1, "surprised": 0, "angry": 2, "done": 0}` (section 6). |
| `verdict` | object or null | One plain verdict for a customer of the affected organisation (section 9). Null for non-incidents. |

## 2. On the event detail only (`GET /v1/events/{id}`)

| Field | Type | Meaning |
|---|---|---|
| `my_reactions` | list or null | Changed (replaces `liked`): the signed-in reader's reaction kinds on it. Null when no session header is sent (signed out). When a session header is sent the answer is `Cache-Control: no-store`. |
| `progress` | object or null | The signed-in reader's ticked steps (section 10). Null when signed out or there is no guidance. |
| `source_advice` | object or null | What a source says to do: `{text, publisher, record_id, url}`. Same text as the old `action_line`, with where it came from. Show first. |
| `guidance` | object or null | General guidance (section 3). Null for non-incidents (research, announcements, legal news, commentary). Shown after `source_advice` when both exist. |
| `impact` | object | What was involved and who is affected (section 4). Always present. |
| `organisation_history` | object or null | Other incidents in our data where the same organisation was the victim (section 5). Null when the incident has no evidenced victim. |
| `related` | list | Up to 5 other incidents sharing a product, a CVE or a threat actor (section 5). |
| `organisation_country` | object or null | `{code, name}` (ISO 3166-1 alpha-2 and English name) for the victim organisation (else the organisation the incident is filed under) when the catalog knows where it is based. Never guessed. |

## 3. `guidance`

```json
{
  "kind": "general",
  "ai_assisted": false,
  "reviewed": false,
  "reviewer": null,
  "caution": "General advice for this kind of incident, not from a source. These steps are drafts that Compromised has not yet reviewed. Check them before you act on them.",
  "playbook": {"id": "company-attacked", "title": "A company you use was attacked"},
  "steps": [
    {
      "id": "watch-for-official-notice",
      "title": "Watch for a notice from SAP",
      "detail": "If you have an account with SAP, look out for an email or a notice on its website saying whether your information was involved.",
      "why": "The company is the first to know what was taken and must tell the people affected.",
      "effort": "No time now",
      "source_url": "https://consumer.ftc.gov/articles/what-know-about-identity-theft",
      "source_name": "US Federal Trade Commission"
    }
  ],
  "generated_at": "2026-12-02T10:00:00Z",
  "model": null
}
```

- Changed: step `source_name` added beside `source_url` (for example "NCSC (UK)", "CISA (US)", "US Federal Trade Commission").

- Served only from reviewed playbooks in production: setting `SERVE_UNREVIEWED_GUIDANCE` (default `false` when `ENVIRONMENT=production`, `true` otherwise). When an unreviewed playbook is not served, `guidance` is null; the verdict is unaffected.
- Each step also has `done_by` (int): how many signed-in readers ticked it on this incident (section 10).
- `kind`: always `"general"` for now (general advice for this kind of incident, never specific to the reader).
- `ai_assisted`: true when Claude Haiku chose and ordered the steps and filled the organisation and product names. It never writes advice: every step's words come from the reviewed playbook files in `api/src/compromised/data/playbooks/`. False when the rules chose them (no Anthropic key, daily cap reached, or the model's answer was refused).
- `reviewed`: false while the playbook is a draft. Every playbook starts as a draft until Niko approves it; `reviewer` is the name that approved it (null until then).
- `caution`: the sentence(s) to show with the steps, always. Wording by case:
  - AI-assisted: "AI-assisted general advice for this kind of incident, not from a source. Take it with a grain of salt and check it before you act on it."
  - Rules only: "General advice for this kind of incident, not from a source. Check it before you act on it."
  - Either, when `reviewed` is false, adds: "These steps are drafts that Compromised has not yet reviewed."
- `steps`: 2 to 6 steps, in the order to show. `effort` is rough, in words ("2 minutes", "10 minutes", "No time now"). `source_url` is the primary guidance the step is drawn from (CISA, NCSC UK, FTC, a vendor's advisory).
- `generated_at`: when this guidance was chosen; it changes only when the incident's evidence changes materially (its type, the data involved, who is affected, the organisation or product named).
- `model`: `"claude-haiku-5-5"` when AI-assisted, else null.

Playbooks (ids): `credentials`, `personal-data`, `payment-cards`, `software-update` (a flaw in something people use), `workplace-software` (a flaw in software businesses run, led by "At work, tell your IT team"; added 2026-12-02), `tampered-software` (copies of software tampered with: remove it, reinstall from the official source; added 2026-12-02 after the audit), `flaw-not-named` (a flaw whose software the sources do not name clearly: no product named; added 2026-12-02), `ransomware`, `phishing-scam`, `internal-only`, `service-outage`, `company-attacked` (an attack or breach where the sources do not yet say what was involved).

## 4. `impact`

```json
{
  "data_types": [
    {"id": "email_addresses", "label": "Email addresses", "evidence": "names, email addresses and phone numbers were accessed", "record_id": 812, "publisher": "BleepingComputer"}
  ],
  "audience": {"value": "customers", "label": "Customers", "evidence": "customers' names, email addresses", "record_id": 812, "publisher": "BleepingComputer"},
  "customer_data": {"value": "yes", "label": "Customer data involved", "evidence": "customers' names, email addresses", "record_id": 812, "publisher": "BleepingComputer"}
}
```

- Each value carries the source's own words (`evidence`, at most 200 characters) and the record and publisher they came from. No evidence, no value.
- `data_types[].id`, fixed vocabulary with labels: `passwords` (Passwords), `login_details` (Usernames or login details), `email_addresses` (Email addresses), `names` (Names), `phone_numbers` (Phone numbers), `postal_addresses` (Home addresses), `dates_of_birth` (Dates of birth), `payment_cards` (Payment card details), `bank_details` (Bank account details), `government_id` (Government ID numbers, such as Social Security or passport numbers), `health_records` (Health information), `source_code` (Source code), `internal_documents` (Internal company documents), `personal_information` (Personal information (details not stated)), `customer_records` (Customer records (details not stated)). Changed: `personal_information` added. The two "details not stated" kinds appear only when no specific personal kind does. Empty list when the sources do not say.
- `audience.value` and label: `customers` (Customers or users of the service), `individuals` (People whose information it held; changed: added for "notices to individuals affected"), `employees` (Employees), `product_users` (People who use the product; for a flaw, with the product role's evidence), `company_only` (The company itself; only when a source says no customer data was involved), `unknown` (Not stated; then `evidence`, `record_id` and `publisher` are null).
- `customer_data.value`: `yes`, `no`, `not_stated` (then `evidence`, `record_id`, `publisher` are null). Labels: "Customer data involved", "No customer data, the company says", "Not stated".
- What is not counted: a kind a sentence denies ("vaults and passwords remained safe"), and anything in a sentence about what a flaw could do ("could expose customer data").
- Attacker claims never supply impact: only press and official sources do.

## 5. `organisation_history` and `related`

```json
"organisation_history": {
  "organisation": {"name": "SAP", "key": "sap"},
  "count": 2,
  "recent": [
    {"id": 140, "headline": "SAP patches critical NetWeaver flaw", "published_at": "2026-11-12T08:00:00Z", "event_type": "vulnerability", "event_type_label": "Vulnerability disclosure"}
  ]
}
```

- `count`: other incidents (not this one, not research or commentary), at any date, in which this organisation (the incident's first evidenced victim) is an evidenced victim, or the product or vendor of a flaw. `recent`: up to 5, newest first.

```json
"related": [
  {"id": 77, "headline": "...", "published_at": "2026-11-20T08:00:00Z", "event_type": "supply_chain", "event_type_label": "Supply-chain compromise", "shared": {"kind": "product", "value": ".NET"}}
]
```

- `shared.kind`: `product`, `cve` or `threat_actor` (a campaign); `value` is what they share. Incidents only, newest first, at most 5, never this incident or one already in `organisation_history.recent`.

## 6. Views and reactions

| Endpoint | Needs | Answers |
|---|---|---|
| `POST /v1/events/{id}/view` body `{"agent": "<the reader's User-Agent>"}` (optional, at most 512 characters) | `WEB_SERVER_TOKEN`; the reader's address in `X-Compromised-Client` (as for rate limits) | 202 `{"counted": bool, "views": int}`; 404 unknown event; 403 without the token. A redirected (merged) id counts for the event it now lives on. |
| `GET /v1/reactions` | nothing (public, `max-age=3600`) | `{"reactions": [{"kind": "useful", "emoji": "👍", "label": "Useful"}, ...]}`, in display order |
| `PUT /v1/events/{id}/reactions/{kind}` | session, csrf | 200 `{"reactions": {...counts}, "my_reactions": [...]}`; reacting twice is fine (still one); 404 unknown event or kind |
| `DELETE /v1/events/{id}/reactions/{kind}` | session, csrf | 200, same shape; taking back one not there is fine |

- A view is not counted when the same reader (address and agent) viewed the same incident in the last 30 minutes, or the agent is a bot, crawler or link-preview fetcher (Slackbot, Twitterbot, facebookexternalhit, Discordbot, WhatsApp, Googlebot and the like), or empty-looking. The web server should call it once per page render of a real page, not for prefetches.
- Nothing about who viewed is stored anywhere: the de-duplication keeps, in the API's memory only, a keyed hash of (address, agent, incident) for 30 minutes under a random key that is never written down and changes on every restart. The database holds only the count.
- Reactions (Changed: replace likes, removed with `POST|DELETE /v1/events/{id}/like`, `likes` and `liked`): a fixed set defined in one place (`api/src/compromised/reactions.py`): `useful` 👍 Useful, `not_useful` 👎 Not useful, `thanks` 🙏 Thanks, `surprised` 😮 Surprised, `angry` 😠 Angry, `done` ✅ Done. One of each kind per account per incident; reacting needs a signed-in reader; counts are public. Stored as (account, incident, kind, time); in the reader's export; deleted with their account. Likes made before this change became `useful`.
- Rate limits: views, reactions, step ticks and share creation share a budget per reader (`RATE_LIMIT_ENGAGEMENT_PER_MINUTE`, default 30).

## 7. "For you"

`GET /v1/account/feed` (signed in, unchanged route and paging) now gives each event a `because` list:

```json
"because": [{"service_id": "6c1d...", "name": "SAP", "key": "sap", "role": "victim"}]
```

- `role`: `victim` (the service was hit), `product` (the service is the software involved), `vendor` (the service makes the software involved), `organisation` (the incident is filed under the service but no role says more). The page can say "Because you use SAP".
- An incident now also matches a service through its roles, not only through the organisation it is filed under: an evidenced victim always; a product or vendor only for a flaw (vulnerability, exploitation, patch release, supply chain). Changed: in a breach the product named is often only the route in ("through an employee's GitHub account") and no longer matches. Reporters never match. The lookup uses the same rule.

`POST /v1/feed/for-services` (signed out, nothing stored or logged), body:

```json
{"services": [{"key": "sap"}, {"name": "Acme Payroll"}], "limit": 20, "cursor": null}
```

- 1 to 50 services, each a catalog `key` or a free-text `name` (at most 100 characters). Answers the curated feed's shape: `{"events": [... each with "because", where service_id is null ...], "next_cursor": ...}`, `Cache-Control: no-store`, the lookup's rate budget. 422 for anything else, without repeating it.

## 8. Three examples (detail, abridged to the new fields)

Examples A to C predate round 2: read `likes`/`liked` as `reactions`/`my_reactions`, and add `verdict` and `progress` as in sections 9 and 10.

A. An exploited flaw with source advice (CISA's required action):

```json
{
  "id": 301, "headline": "CISA Adds Cisco ASA Flaw to Known Exploited Vulnerabilities Catalog",
  "event_type": "exploitation", "views": 41, "likes": 3, "liked": null,
  "source_advice": {"text": "Apply mitigations in accordance with vendor instructions.", "publisher": "CISA Known Exploited Vulnerabilities", "record_id": 990, "url": "https://www.cisa.gov/known-exploited-vulnerabilities-catalog"},
  "guidance": {"kind": "general", "ai_assisted": false, "reviewed": false, "reviewer": null,
    "caution": "General advice for this kind of incident, not from a source. These steps are drafts that Compromised has not yet reviewed. Check them before you act on them.",
    "playbook": {"id": "software-update", "title": "A flaw in software you may run"},
    "steps": [{"id": "update-now", "title": "Update Cisco ASA", "detail": "...", "why": "...", "effort": "10 minutes", "source_url": "https://www.cisa.gov/...", "source_name": "CISA"}],
    "generated_at": "2026-12-02T10:00:00Z", "model": null},
  "impact": {"data_types": [], "audience": {"value": "product_users", "label": "People who use the product", "evidence": "Cisco ASA", "record_id": 990, "publisher": "CISA Known Exploited Vulnerabilities"}, "customer_data": {"value": "not_stated", "label": "Not stated", "evidence": null, "record_id": null, "publisher": null}},
  "organisation_history": null,
  "related": [{"id": 288, "headline": "...", "published_at": "2026-11-28T09:00:00Z", "event_type": "vulnerability", "event_type_label": "Vulnerability disclosure", "shared": {"kind": "product", "value": "Cisco ASA"}}],
  "organisation_country": {"code": "US", "name": "United States"}
}
```

B. A breach with only general guidance:

```json
{
  "id": 412, "headline": "SAP Confirms Cyberattack", "event_type": "attack", "views": 7, "likes": 0, "liked": false,
  "source_advice": null,
  "guidance": {"kind": "general", "ai_assisted": true, "reviewed": false, "reviewer": null,
    "caution": "AI-assisted general advice for this kind of incident, not from a source. Take it with a grain of salt and check it before you act on it. These steps are drafts that Compromised has not yet reviewed.",
    "playbook": {"id": "company-attacked", "title": "A company you use was attacked"},
    "steps": ["... 3 to 5 steps ..."], "generated_at": "2026-12-02T10:00:00Z", "model": "claude-haiku-5-5"},
  "impact": {"data_types": [], "audience": {"value": "unknown", "label": "Not stated", "evidence": null, "record_id": null, "publisher": null}, "customer_data": {"value": "not_stated", "label": "Not stated", "evidence": null, "record_id": null, "publisher": null}},
  "organisation_history": {"organisation": {"name": "SAP", "key": "sap"}, "count": 0, "recent": []},
  "related": [],
  "organisation_country": {"code": "DE", "name": "Germany"}
}
```

C. Neither a victim nor data types (an announcement):

```json
{
  "id": 56, "headline": "OpenAI and Cisco announce ...", "event_type": "announcement", "is_incident": false,
  "views": 0, "likes": 0, "liked": null,
  "source_advice": null, "guidance": null,
  "impact": {"data_types": [], "audience": {"value": "unknown", "label": "Not stated", "evidence": null, "record_id": null, "publisher": null}, "customer_data": {"value": "not_stated", "label": "Not stated", "evidence": null, "record_id": null, "publisher": null}},
  "organisation_history": null, "related": [], "organisation_country": null
}
```

## 9. `verdict` (round 2)

```json
"verdict": {
  "level": "act_now",
  "label": "Act now",
  "reason": "Sources say passwords were taken, so customers should change theirs now.",
  "ai_assisted": true,
  "caution": "AI-assessed from what the sources say, for customers in general, not about you. Check it before you act on it.",
  "basis": [
    {"kind": "data_type", "value": "passwords", "label": "Passwords", "evidence": "hackers stole customers' passwords", "record_id": 812, "publisher": "BleepingComputer"}
  ],
  "floor": "act_now",
  "generated_at": "2026-12-02T10:00:00Z",
  "model": "claude-haiku-5-5"
}
```

- `level`, in this order everywhere (both halves of version 1, `config.VERDICT_LEVELS`): `act_now` (Act now), `worth_checking` (Worth checking), `not_enough_known` (Not enough known yet), `no_action` (No action needed). **Changed 2026-12-02 (verdict tightening):** the order of the last two was swapped to match the email-and-teams half. About a customer of the affected organisation in general; never a statement that this reader was affected.
- Rules first (`pipeline/verdict.py`), with no key:
  - passwords, login details, payment cards or bank details evidenced: `act_now` (also the floor);
  - government ID or health information evidenced: `worth_checking` (also the floor);
  - other personal data, or customer data stated as involved: `worth_checking`;
  - **Changed 2026-12-02 (verdict tightening).** A flaw (vulnerability, exploitation, patch, supply chain) is `act_now` only when both hold: a source confirms attackers are using it (CISA's catalog of exploited flaws, a structured "exploited" field, or a sentence saying so with no "suspected", "may", "could" or the like in it; "zero-day" alone is not confirmation), and it is in something ordinary people use and update themselves (a product, or with no product named its vendor, on the catalog's `people_use` list in `data/catalog.json`). Then the floor is `worth_checking`.
  - a confirmed exploited flaw in anything else (software businesses run): `worth_checking`, floor and ceiling `worth_checking`, reason "Attackers are already using this flaw in software that businesses run, so IT teams who run it should update it; most people have nothing to do."; an unconfirmed flaw there: `worth_checking`, ceiling `worth_checking`, reason "A flaw has been reported in software that businesses run, so IT teams who run it should check for updates; most people have nothing to do.";
  - an unconfirmed flaw in something people use: `worth_checking`;
  - the words of a catalog or advisory entry ("Use of Hard-coded Credentials") describe the kind of flaw and are not read for data taken;
  - the company says no customer data was involved and only its own files are named: `no_action`;
  - otherwise, including an attacker's claim nobody else reported: `not_enough_known`.
- With a key, Claude Haiku proposes the level and one sentence of reason from the wrapped, untrusted headlines and excerpts and the `impact` fields. Kept only if: the level is not below `floor` nor above the rules' ceiling (stored in `event_verdicts.ceiling`, not in the API: `worth_checking` for software businesses run, so the model never makes one `act_now`); `no_action` only when a source says no customer data was involved; the reason is plain text of at most 200 characters with no link and no "you" or "your" (it describes customers in general); and the sources say something about what was involved or it is a flaw. When the sources say nothing, the verdict is the rules' (`not_enough_known`) and the model is not asked. Then `ai_assisted` is true and `model` is set.
- `basis`: the evidence it rests on, each `{kind: data_type | audience | customer_data | flaw, value, label, evidence, record_id, publisher}`; empty for `not_enough_known`.
- `floor`: the lowest level the evidence allows, or null.
- `generated_at`: when the level or reason last changed; regenerated only when the evidence changes. Never touches trust status or the confidence score.
- Stored in table `event_verdicts` (`event_id`, `level`, `reason`, `ai_assisted`, `decided_at`, plus `basis`, `floor` and the model's fields), which the email-and-teams branch reads.

## 10. Step progress (round 2)

| Endpoint | Needs | Answers |
|---|---|---|
| `PUT /v1/events/{id}/steps/{step_id}` | session, csrf | 200 the reader's `progress` for the incident (below); 404 unknown event, or a step id not in the incident's playbook |
| `DELETE /v1/events/{id}/steps/{step_id}` | session, csrf | 200, same shape |
| `GET /v1/account/progress` | session | per service: `{"services": [{"service_id", "name", "key", "incidents": [{"id", "headline", "done_count", "total", "handled"}], "started": int, "handled": int}]}` |

```json
"progress": {"done": ["watch-for-official-notice", "change-reused-passwords"], "done_count": 2, "total": 5, "handled": false}
```

- Steps are remembered per account, per incident, by the playbook's stable step ids, so progress survives regeneration. `total` and `done_count` count the steps shown now; `handled` is true when every shown step is done.
- `GET /v1/account/progress` lists, for each of the reader's services, the incidents involving it on which the reader ticked at least one step ("3 of 5 done", handled or not), newest first, at most 20 per service.
- Each step's `done_by` (in `guidance.steps`) is the number of readers who ticked it on that incident: a count only, no names.
- Progress is in the reader's export and deleted with their account.

## 11. Display name and share links (round 2)

| Endpoint | Needs | Answers |
|---|---|---|
| `PUT /v1/account/display-name` `{"display_name": "Niko" or null}` | session, csrf | 200 `{"display_name": ...}`; 422 if not 1 to 40 characters of letters, digits, spaces and `.'-`, or if it contains an email address or a link |
| `POST /v1/shares` `{"event_id": int, "anonymous": bool, "days": int (optional, 1-365, default 90)}` | session, csrf | 201 `{"token": "...", "path": "/s/<token>", "expires_at": ..., "shared_by": "Niko" or null}`; 404 unknown event |
| `GET /v1/shares/{token}` | nothing (public, `max-age=60`) | 200 `{"shared_by", "expires_at", "incident": {"id", "headline", "published_at", "date_kind", "summary", "event_type", "event_type_label", "organisation"}, "verdict", "guidance", "sources": [{"publisher", "url", "headline"}]}`; 404 unknown or expired |

- `GET /v1/account` gains `display_name` (null until set). The display name is never the email address and is in the export.
- A share token is 22 random URL-safe characters; only its SHA-256 is stored, with the incident, the sharing account, whether it is anonymous, and when it was made and ends. The URL carries nothing else. `shared_by` is the sharer's current display name unless the share is anonymous or no name is set (then null). Deleting the account deletes its shares; the export lists them (incident, anonymous, created, ends; not the token, which is not stored).
- Signed-out sharing is the plain incident link; nothing to call.

## 12. Card fields and plain words (added 2026-12-02, overnight audit findings 3, 4 and 22)

On every event in every list (`/v1/events`, `/v1/search`, `/v1/trending`, the curated and "for you" feeds) and on the detail, with no extra request per card:

```json
"verdict": {"level": "worth_checking", "label": "Worth checking", "reason": "Attackers are already using this flaw in software that businesses run, so IT teams who run it should update it; most people have nothing to do.", "ai_assisted": false, "caution": "...", "basis": [], "floor": "worth_checking", "generated_at": "2026-12-02T10:00:00Z", "model": null},
"first_step": {"id": "tell-your-it-team", "title": "At work, tell your IT team"},
"plain_summary": "Attackers are already using a flaw that lets attackers reach files they should not in Gateway, made by Acme Systems. CISA added it to its list of exploited flaws on 20 November 2026.",
"action_plain": "Install the latest Gateway update from Acme Systems, or follow its advice if there is no update yet. If neither exists, stop using it until there is."
```

- A card shows `verdict.label` and `verdict.reason` (the verdict, section 9), then `first_step.title`. `first_step` is the first step of the incident's general guidance (section 3), the same one the page shows first, including the AI-tailored order when it applies. It is null where the page has no guidance: not an incident, commentary, or (production by default) a playbook not yet reviewed. Research has no verdict and no first step, so a card there shows neither and never "no source has said yet".
- `plain_summary` and `action_plain` are written by fixed rules, not AI, for an entry of CISA's catalog of exploited flaws (`pipeline/plain_words.py`); null for everything else. Show `summary` (the model's, labelled AI) when present, else `plain_summary`. The headline stays the publisher's.
- `source_advice` (detail) gains `plain`, the same as `action_plain`: the source's own words stay in `text`.
- `verdict.level` is listed in the order act_now, worth_checking, not_enough_known, no_action (section 9).
- Attacker claims: a placeholder ("Company #286", "Coming Soon .... (test.org)", a masked name) is not stored, and one stored before is not an incident and appears nowhere; a claimed name is shown without a ticker, a web address in brackets or a glued acronym; one group's claims about one victim within two weeks are one incident (`pipeline/claims.py`).

## 13. Audit corrections (2026-12-02)

The audits of 2026-12-02 found verdicts and steps that said more than the sources. The rule since: a verdict reason, a step and a service match state only what a stored source states. Shapes are unchanged except where marked **new field**.

- **Verdict reasons** (section 9) added: `suspected` ("Sources say the maker suspects this flaw may have been used in attacks, which is not confirmed; anyone with the software should update it.", Worth checking), `tampered` (supply-chain incidents, Worth checking), `unnamed_flaw` (a flaw whose software the sources do not name: Not enough known yet, no product named anywhere). The ID-or-health reason now names the data the source names ("Sources say passport details were involved, ..."). A flaw that CISA lists as exploited is judged as a flaw even inside a breach story.
- **Steps**: an app on Android or iOS is updated "from your app store" (step `update-from-app-store`); a flaw with no fix yet gets `no-fix-yet` instead of "update"; no step says attackers use a flaw unless a source confirms it; US-only steps (credit freeze, IdentityTheft.gov) appear only when the organisation is in the US or the data named exists only there (Social Security numbers), and a country-neutral `ask-id-issuer` step appears otherwise. Every step reads correctly when the organisation is unknown ("your account with the company").
- **Not incidents**: round-ups ("ThreatsDay: ..."), columns and video series, and disclosure-policy news have no verdict and no guidance (`event_type` commentary or legal_policy).
- **Names**: a product taken from a headline must be in the catalog or appear word for word in the excerpt; a structured product is named with its maker ("Drupal Core", "Optimizely Web Experimentation"); a headline names a product only in a flaw story (a breach "through a GitHub account" is not about GitHub).
- **Grouping**: a record naming three or more CVEs (a threat report, a list) neither joins nor is joined by a shared CVE.
- **new field** `date_kind` on every event: `"listed"` when the date is the day CISA added the flaw to its catalog (say "Added to CISA's list on ..."), else `"reported"`.
- **new field** `level` on each service of `GET /v1/account/services`: the most urgent verdict among the incidents that involve the service (the feed's rule), or null; a tile shows it.
- **new fields** on `GET /v1/lookup/names` items: `people_use` (the catalog part is ordered people use first) and `from_incidents` (true for an organisation with an evidenced incident that the catalog does not know; its `key` and `logo_key` are null, so add it by name). Cached 5 minutes instead of an hour.

## 14. Step kind, hosted services and rebuilding groups (2026-12-02)

- **new field** `kind` on every guidance step: `"action"` (something to do, may be ticked) or `"note"` (something to know or not to do, shown without a tick box). Steps whose effort reads "No time now" or "None" are notes.
- Playbook `hosted-service`: a flaw in a service its maker runs and fixes on its own side (a package registry, a cloud management service). Verdict reason `hosted`, Worth checking, no "update" step.
- Step `change-master-password` leads when the organisation hit is a password manager.
- A company that confirms, discloses or notifies about its own breach is its victim, also when its name ends in "Group".
- Grouping: the same set of two or more CVEs named again within 30 days is one incident; one shared CVE keeps the 7-day window.
- `pnpm db:rebuild-groups` (`compromised.rebuild`): rebuilds every incident's grouping from its stored records under the current rules, splitting as well as joining; a dry run by default that prints each split and join, `--apply` to make them. An incident's address and what readers attached to it stay with the part holding most of its records; joined incidents redirect and bring their reader data with them.

## 15. Every incident (2026-12-02)

`GET /v1/incidents?limit=&cursor=`: every stored incident, attacker claims included, newest first, paged by `next_cursor` exactly like `/v1/events`, each item the usual event shape. A claim is marked by `trust.status` ("claimed") and its sources' `claim: true`. Left out: commentary, research, announcements, legal or policy news and placeholder claims ("Company #286"), which are not incidents. Cached 15 seconds, like the feed.

## 16. Final audit corrections (2026-12-03)

- An exploited flaw has one update step, `update-now-first` ("Update <product> now", "... before any other update ..."); `update-first-when-exploited` is gone from `software-update`, and `workplace-software` no longer pairs "Whoever runs it: update it first" with "If you run it yourself, update it".
- A Chromium flaw names "Google Chrome and other Chromium-based browsers such as Edge"; a product named exactly as a catalog alias reads as the catalog's name.
- `cves` on an incident: its catalog and advisory entries' CVEs when it has any, else all its sources name.
- New verdict reasons `no_fix` and `no_fix_workplace` for flaws sources say have no fix yet. The stored `exploited` flag now means a source confirms exploitation, as the verdict reads it.
- `sources[].excerpt` is shown cut at its last whole sentence and without the publisher's call to action ("Read our analysis ..."); the stored record is unchanged.
- An organisation that is not a service people hold accounts with gets `watch-for-organisations-word` (a note) instead of `watch-for-official-notice` ("If you have an account ...").
- A claimed victim name that is a sentence fragment is a placeholder (not an incident).
- `GET /v1/lookup/names`: `people_use` is false for catalog entries people use only inside something else (WebKit); they sort after everyday services.
