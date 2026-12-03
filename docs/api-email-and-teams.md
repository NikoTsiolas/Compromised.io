# API contract: email alerts and teams (2026-12-02)

Branch `claude/email-and-teams-42619a`, from `mvp` at `6870d50`. Written before the code so the
design session can build screens against it; when the code has to differ, this file changes in the
same commit. Migrations `020_email_alerts.sql` and `021_teams.sql`. Everything is additive.

Conventions (as in [api-incident-substance.md](api-incident-substance.md) and "Accounts as built"
in the wiki): every route needs `WEB_SERVER_TOKEN` in `X-Compromised-Web`; "session" is
`X-Compromised-Session`, "csrf" is `X-Compromised-CSRF`; every answer is `Cache-Control: no-store`;
bodies are JSON; a refusal never repeats what was sent; times are UTC ISO 8601. Ids are UUIDs.
Errors are `{"detail": "<a sentence to show>"}`.

Verdict levels used throughout: `act_now` ("Act now"), `worth_checking` ("Worth checking"),
`no_action` ("No action needed"), `not_enough_known` ("Not enough known yet"), and `null` when an
incident has no verdict yet. The verdict comes from the incident-substance work; until it exists
every incident counts as `null`.

## 1. Email for one reader

### Preferences

| Endpoint | Needs | Answers |
|---|---|---|
| `GET /v1/account/email` | session | `{"alerts": bool, "digest": bool, "alert_levels": ["act_now", "worth_checking"], "digest_day": "monday", "sending": bool}` |
| `PUT /v1/account/email` `{"alerts"?: bool, "digest"?: bool}` | session, csrf | the same object |

- Both start **off**. The privacy page promises email "only for alerts the reader turns on". The
  screen that offers them should say what each sends (texts below).
- `alert_levels` is the site-wide rule (setting `ALERT_LEVELS`), shown so the page can explain it:
  "We email you at once only when we say Act now or Worth checking. Everything else waits for the
  weekly email."
- `sending`: false while email is off on the server (no provider configured); the page can then say
  "Email isn't switched on yet" and still let the reader set their choice.
- Turning alerts on never emails about incidents from before that moment.

### Unsubscribe (no sign-in)

Every email carries an unsubscribe link `SITE_URL/email/unsubscribe?token=<t>` and the headers
`List-Unsubscribe: <SITE_URL/email/unsubscribe?token=<t>>` and
`List-Unsubscribe-Post: List-Unsubscribe=One-Click` (RFC 8058). The token is signed by the server
(HMAC-SHA-256 with `LINK_SIGNING_KEY`) and names one recipient and one kind of email; it never
expires, needs no sign-in and does nothing but stop that kind of email.

The web app must provide `/email/unsubscribe`:
- `GET`: a page with one button ("Stop these emails"). Opening the page changes nothing (mail
  scanners open links).
- `POST` (the button, and mail providers' one-click, which posts `List-Unsubscribe=One-Click` as a
  form body with no cookie): pass the token to the API and show "Done. We won't send you these
  emails again." Must accept the post without the site's forgery token or a session (that is the
  point of one-click), so it must not do anything else.

| Endpoint | Needs | Answers |
|---|---|---|
| `POST /v1/email/unsubscribe` `{"token": "..."}` | nothing but `WEB_SERVER_TOKEN` | 200 `{"stopped": "alerts" \| "digest" \| "team_digest", "team": "<team name>" \| null}`; 400 `{"detail": "This link is not valid."}` for a token that fails its signature or names something deleted. Repeating it is fine. |

### The emails (texts are the API's; HTML part is the same words, plain, no images)

Rules for every email: plain text part and a simple HTML part (one column, system fonts, real
headings and links with descriptive text, `lang="en"`); **no images, no remote content, no
tracking pixels or tracked links**; every link points to `SITE_URL`; anything from a feed (a
headline) is escaped in the HTML and stripped of line breaks in a subject. No email ever says the
reader was compromised or exposed.

**Alert** (sent once per account per incident; sent again only if the verdict rises from Worth
checking to Act now):

```
Subject: Act now: Acme Payroll named in a security incident

Act now: Acme Payroll, a service on your list, is named in a security incident.

Acme Payroll confirms breach of customer database

Why "Act now": Passwords were taken, according to the company.
(This verdict was assessed with AI.)          <- only when the verdict is AI-assisted

This does not mean your own account was affected. The incident page says what is known, how sure
we are, and what you can do:
https://compromised.example/events/412

You get this because you turned on alerts for your Compromised account.
Change your emails: https://compromised.example/account/email
Stop alerts: https://compromised.example/email/unsubscribe?token=...
```

The subject begins "Worth checking:" for that level. When several services on the list match, the
first in the reader's own order is named and the line reads "Acme Payroll and 2 other services on
your list are named ...".

**Weekly digest** (Mondays from 08:00 UTC, only when something matched in the 7 days before; an
empty week sends nothing):

```
Subject: Your week on Compromised: 3 incidents involving your services

This week, 3 incidents named services on your list.

Act now
- Acme Payroll confirms breach of customer database (Acme Payroll)
  https://compromised.example/events/412

Worth checking
- ...

No verdict yet                                    <- one section per verdict, in this order:
- ...                                                Act now, Worth checking, Not enough known yet,
                                                     No action needed, No verdict yet

None of this means your own accounts were affected. Each page says what is known and what you
can do.

You get this weekly email because you turned it on for your Compromised account.
Change your emails: https://compromised.example/account/email
Stop the weekly email: https://compromised.example/email/unsubscribe?token=...
```

At most 25 incidents are listed; past that the email says "and 12 more on your page:
SITE_URL/my-services".

## 2. Teams

A team is a name, a shared list of the tools the company uses, members (accounts; `owner` or
`member`), chat channels to post to (Slack or Microsoft Teams incoming webhooks) and colleagues'
addresses for a weekly email. Any signed-in account can make one (at most 10 teams per account).
Nothing records which member did or read what.

### Team and members

| Endpoint | Needs | Answers |
|---|---|---|
| `GET /v1/teams` | session | `{"teams": [{"id", "name", "role", "created_at", "members": n, "tools": n}]}` |
| `POST /v1/teams` `{"name"}` | session, csrf | 201 the team (below); you are its owner |
| `GET /v1/teams/{id}` | session, member | the team |
| `PATCH /v1/teams/{id}` `{"name"}` | session, csrf, owner | the team |
| `DELETE /v1/teams/{id}` | session, csrf, owner | 204; everything of the team is removed |
| `PATCH /v1/teams/{id}/members/{member_id}` `{"role": "owner"\|"member"}` | session, csrf, owner | the member; 409 when it would leave no owner |
| `DELETE /v1/teams/{id}/members/{member_id}` | session, csrf, owner (or the member themself: leaving) | 204; 409 when it would leave no owner |

The team:

```json
{
  "id": "7d0c...", "name": "Riverside Dental", "role": "owner", "created_at": "2026-12-02T10:00:00Z",
  "members": [{"id": "a1b2...", "role": "owner", "joined_at": "2026-12-02T10:00:00Z", "you": true, "email": "niko@example.com"}],
  "tools": [{"id": "c3d4...", "key": "microsoft-365", "name": "Microsoft 365", "logo_key": "microsoft"}],
  "tool_limit": 200,
  "channels": [{"id": "e5f6...", "kind": "slack", "label": "#it-alerts", "url_hint": "hooks.slack.com/…/…x7Qz", "status": "active", "last_posted_at": null, "failures": 0, "disabled_reason": null}],
  "recipients": [{"id": "0a1b...", "email": "sam@example.com", "status": "pending", "invited_at": "...", "confirmed_at": null}],
  "delivery": {"chat_levels": ["act_now", "worth_checking"], "excluded_sources": ["ransomware-live"]}
}
```

- `members[].email` is shown to the team's owners only (members see roles and dates); `channels`
  and `recipients` are shown to owners only (empty lists for members).
- Names: 1 to 60 characters of letters, digits, spaces and `& ' - . , ( )`; anything that looks like
  a web address or email address is refused (422 "Use the company's name, without a web
  address."). The name appears in emails to people who have not agreed to anything yet, so it must
  not be usable to carry a link.

### Joining a team

There is one way in: an owner invites an address (below). The invitation email has a confirm link
`SITE_URL/teams/confirm#token=<t>` (the token is in the fragment, like sign-in, so it reaches no
log). The page reads it and, after the reader presses "Confirm", posts it:

| Endpoint | Needs | Answers |
|---|---|---|
| `POST /v1/teams/invitations/confirm` `{"token"}` | optional session (with csrf when present) | 200 `{"team": {"name"}, "weekly_email": true, "member": bool}`; 400 used, unknown or invalid |

Confirming turns on the team's weekly email for that address. If the reader is signed in **and**
their account's address is the invited address, they also become a `member` of the team (`member:
true`); otherwise they get the email only and the page can say "Sign in with this address to see
the team's page." A confirm token works once and stops after 14 days.

### Tools

| Endpoint | Needs | Answers |
|---|---|---|
| `POST /v1/teams/{id}/tools` `{"key"}` or `{"name"}` | session, csrf, owner | 201 the tool (existing one if already there) |
| `POST /v1/teams/{id}/tools/import` `{"names": [...]}` (1-50) | session, csrf, owner | `{"tools", "not_added"}` |
| `DELETE /v1/teams/{id}/tools/{tool_id}` | session, csrf, owner | 204 |

Same rules as My services (catalog key or free text up to 100 characters), at most 200 per team.
A typed name (one the catalog does not know) may not look like a web or email address, since it
appears in colleagues' emails and chat posts: 422 "Type the tool's name, without a web address."
(an import skips such names). Pick catalog entries such as Node.js from the list.

### Chat channels (incoming webhooks)

| Endpoint | Needs | Answers |
|---|---|---|
| `POST /v1/teams/{id}/channels` `{"kind": "slack"\|"teams", "url", "label"?}` | session, csrf, owner | 201 the channel (never the URL) |
| `POST /v1/teams/{id}/channels/{channel_id}/test` | session, csrf, owner | 200 `{"ok": true}` or 200 `{"ok": false, "reason": "<sentence>"}`; 429 more than 5 tests an hour per team |
| `POST /v1/teams/{id}/channels/{channel_id}/enable` | session, csrf, owner | the channel (status `active`, failures reset) |
| `DELETE /v1/teams/{id}/channels/{channel_id}` | session, csrf, owner | 204 |

- At most 3 channels per team. `label` is the owner's own name for it (1-60 characters, same
  characters as a team name plus `_` and one leading `#`), default "Slack channel" / "Teams
  channel". A leading `#` is kept and spaces after it dropped: "# it-alerts" is stored
  "#it-alerts". Anything else, or anything shaped like a web or email address, is refused with
  422 "Use the channel's name, without a web address." (2026-12-03)
- The URL is a secret: it is checked, encrypted (`WEBHOOK_ENCRYPTION_KEY`), and **never returned
  again**, logged, or put in an export. `url_hint` shows the host and the last 4 characters.
- Accepted URLs (anything else is 422 "Paste the webhook address Slack or Microsoft Teams gave
  you."): `https`, no user or password, port 443 or none, and the host on the allow-list: Slack
  `hooks.slack.com`; Microsoft Teams: hosts ending `.environment.api.powerplatform.com` or
  `.logic.azure.com` (section 4).
- `status`: `active`, or `disabled` with `disabled_reason`: "The channel refused our posts (it may
  have been deleted)." after a 403/404/410 answer, or "Posting failed 5 times in a row." Re-enable
  with `/enable` after fixing it (a test post is a good idea first).
- What gets posted: each incident that names one of the team's tools and whose verdict is in
  `chat_levels` (the same `ALERT_LEVELS` rule as reader alerts), once per channel per incident
  (again if the verdict rises), at most 20 posts per team per hour (the rest wait), never an
  incident known only from an excluded source (`excluded_sources`, setting
  `TEAM_EXCLUDED_SOURCES`, default `ransomware-live`, whose data is licensed for personal,
  non-commercial use only).

Message content (all ours; feed text escaped for Slack mrkdwn and for Adaptive Card markdown):

Slack:
```json
{"text": "Act now: Acme Payroll confirms breach of customer database",
 "blocks": [{"type": "section", "text": {"type": "mrkdwn",
   "text": "*Act now* · Acme Payroll confirms breach of customer database\nYour tool: Acme Payroll\n<https://compromised.example/events/412|Open on Compromised>", "verbatim": true}}]}
```

Microsoft Teams (Workflows webhook, Adaptive Card 1.4; feed text goes only into `TextRun`s, which
render no Markdown, so nothing in a headline can become a link or formatting):
```json
{"type": "message", "attachments": [{"contentType": "application/vnd.microsoft.card.adaptive", "contentUrl": null, "content": {
  "type": "AdaptiveCard", "$schema": "http://adaptivecards.io/schemas/adaptive-card.json", "version": "1.4",
  "body": [
    {"type": "TextBlock", "text": "Act now", "weight": "Bolder", "wrap": true},
    {"type": "RichTextBlock", "inlines": [{"type": "TextRun", "text": "Acme Payroll confirms breach of customer database"}]},
    {"type": "RichTextBlock", "inlines": [{"type": "TextRun", "text": "Your tool: Acme Payroll", "isSubtle": true}]}],
  "actions": [{"type": "Action.OpenUrl", "title": "Open on Compromised", "url": "https://compromised.example/events/412"}]}}]}
```

The test post says "Test from Compromised: this channel will get incidents that name Riverside
Dental's tools." with a link to `SITE_URL`.

### Colleagues' weekly email (double opt-in)

| Endpoint | Needs | Answers |
|---|---|---|
| `POST /v1/teams/{id}/recipients` `{"email"}` | session, csrf, owner | 201 the recipient (`status: "pending"`); 422 not an address; 429 limits (below) |
| `DELETE /v1/teams/{id}/recipients/{recipient_id}` | session, csrf, owner | 204 |
| `POST /v1/email/never` `{"token"}` | `WEB_SERVER_TOKEN` only | 200 `{"blocked": true}`; 400 invalid. Repeating it is fine. |

- An invited address receives **exactly one** email, the confirmation, and nothing else until it is
  confirmed. (Every email is sent by the worker, within about 15 seconds of being queued.) A member
  who wants the weekly email invites their own address like anyone else. Inviting an address that is already pending or confirmed sends nothing again.
- Limits: 20 invitations per team per day (removing addresses does not give any back), 20 per
  inviting account per day, and an address gets at
  most 3 confirmation emails in 30 days from all teams together. Over a limit: 429 "Too many
  invitations. Try again tomorrow." An address can always be added again after it confirms.
- "This wasn't me" link: `SITE_URL/email/never#token=<t>`; the page posts it to `/v1/email/never`.
  It removes the address from every team and blocks it from all future team invitations (an
  invitation to a blocked address answers 201 `pending` as usual and sends nothing, so the block
  is not revealed). Only a keyed hash of the address is kept for the block.
- A confirmed colleague gets the team's weekly email (the team's incidents of the 7 days before) on Mondays,
  with its own unsubscribe link. Empty weeks send nothing.

Invitation email:
```
Subject: Confirm weekly security emails for Riverside Dental

Someone at Riverside Dental asked Compromised to send this address a weekly email about security
incidents involving the tools Riverside Dental uses.

Nothing will be sent unless you confirm:
https://compromised.example/teams/confirm#token=...

If you don't want this, ignore this email. We won't email you again about it.

If you don't know Riverside Dental or never want these invitations, use this link and we will
never send you another one:
https://compromised.example/email/never#token=...

Compromised tells people when a service they use was hit by a security incident.
```

Team weekly email:
```
Subject: Riverside Dental: 2 incidents involving your tools this week

This week, 2 incidents named tools Riverside Dental uses.

Act now
- Acme Payroll confirms breach of customer database (Acme Payroll)
  https://compromised.example/events/412
...

None of this means your company was affected. Each page says what is known and what you can do.

You get this because you confirmed weekly emails for Riverside Dental.
Stop these emails: https://compromised.example/email/unsubscribe?token=...
```

## 3. Admin summary

`GET /v1/teams/{id}/summary?days=7|30|90` (session, owner; default 30):

```json
{
  "team": {"id": "7d0c...", "name": "Riverside Dental"},
  "period": {"from": "2026-11-02T10:00:00Z", "to": "2026-12-02T10:00:00Z", "days": 30},
  "total": 4,
  "by_verdict": {"act_now": 1, "worth_checking": 1, "not_enough_known": 0, "no_action": 1, "none": 1},
  "by_tool": [
    {"tool_id": "c3d4...", "name": "Acme Payroll", "total": 2, "by_verdict": {"act_now": 1, "worth_checking": 0, "not_enough_known": 0, "no_action": 1, "none": 0}}
  ],
  "incidents": [
    {"id": 412, "headline": "Acme Payroll confirms breach of customer database", "published_at": "2026-11-30T08:00:00Z", "verdict": "act_now", "tools": ["Acme Payroll"], "url": "https://compromised.example/events/412"}
  ]
}
```

Incidents (not commentary) published in the period that name any of the team's tools, newest first,
at most 50 listed (`total` counts all). An incident naming two tools counts once in `total` and
`by_verdict` and once under each tool. `by_tool` lists tools with at least one incident, most first.
Like everything for teams, the summary leaves out incidents known only from an excluded source
(`TEAM_EXCLUDED_SOURCES`): a team is a workplace, and Ransomware.live's data is licensed for
personal, non-commercial use only.

## 4. Microsoft Teams endpoints

Checked 2026-12-02 against Microsoft's own pages:

- Office 365 Connectors in Teams, including connector-based Incoming Webhooks
  (`*.webhook.office.com`), were retired in May 2026; the last rollout ran 18 to 22 May 2026. They
  are **not** accepted. Sources: [Create an Incoming Webhook](https://learn.microsoft.com/en-us/microsoftteams/platform/webhooks-and-connectors/how-to/add-incoming-webhook)
  (updated 2026-10-28) and [Retirement of Office 365 connectors within Microsoft Teams](https://devblogs.microsoft.com/microsoft365dev/retirement-of-office-365-connectors-within-microsoft-teams/)
  (last update 2026-04-14).
- The replacement is the Teams **Workflows** app ("Post to a channel when a webhook request is
  received"), a Power Automate flow with an HTTP trigger. Microsoft moved those trigger URLs off
  `logic.azure.com` on 2025-11-30 ([Troubleshoot flow triggers](https://learn.microsoft.com/en-us/troubleshoot/power-platform/power-automate/flow-run-issues/triggers-troubleshoot),
  updated 2026-08-11), and lists the domains the "When an HTTP request is received" trigger uses as
  `*.api.powerplatform.com` and `*.logic.azure.com` for the public cloud ([IP address configuration](https://learn.microsoft.com/en-us/power-automate/ip-address-configuration),
  updated 2026-12-01). Microsoft does not document the exact host; the new URLs seen in practice
  are `https://<id>.<nn>.environment.api.powerplatform.com/powerautomate/automations/direct/workflows/…/triggers/manual/paths/invoke?api-version=1&sp=…&sv=…&sig=…`.
- **Decision:** accept hosts ending `.environment.api.powerplatform.com` and `.logic.azure.com`
  (still used by flows on the older architecture), port 443 written or not, any path (Microsoft
  is changing the path: `/direct/cu/20/workflows/…` from June 2026). Government and China clouds
  are not accepted. The body is the documented Adaptive Card message
  ([Microsoft Teams connector](https://learn.microsoft.com/en-us/connectors/teams/), "When a Teams
  webhook request is received"); any 2xx answer counts as success (the trigger answers 202 Accepted:
  [Request trigger](https://learn.microsoft.com/en-us/azure/connectors/connectors-native-reqres));
  posts stay under the documented 28 KB.
- Slack, for comparison: [Sending messages using incoming webhooks](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks)
  (host `hooks.slack.com`, 200 `ok`), [Formatting message text](https://docs.slack.dev/messaging/formatting-message-text)
  (escape `&`, `<`, `>` only; mentions need `<…>`, so escaping `<` neutralises them; `verbatim:
  true` stops auto-linking), [Rate limits](https://docs.slack.dev/apis/web-api/rate-limits) (1 per
  second per channel; 429 with `Retry-After`). GovSlack (`slack-gov.com`) is not accepted.

## 5. Export and deletion

`GET /v1/account/export` gains:

```json
"email": {"alerts": false, "digest": true, "alerts_sent": [{"event_id": 412, "level": "act_now", "sent_at": "..."}]},
"teams": [{"id": "...", "name": "Riverside Dental", "role": "owner", "joined_at": "...", "tools": ["Acme Payroll"], "channels": 1, "recipients": 2}]
```

(Webhook URLs and colleagues' addresses are not the account holder's personal data and are left
out; the counts say they exist.)

`DELETE /v1/account` also removes the account's memberships, its email preferences and sent-alert
records, and any team weekly-email subscription for the account's own address. For each team the
account owned alone, ownership passes to the member who joined earliest; a team left with no
member is deleted with its tools, channels and colleagues' addresses.

## 6. Settings (environment)

| Variable | Default | Meaning |
|---|---|---|
| `ALERT_LEVELS` | `act_now,worth_checking` | Verdicts that send an alert at once (and a chat post). Everything else waits for the weekly email. |
| `TEAM_EXCLUDED_SOURCES` | `ransomware-live` | Source ids whose incidents are never posted to team chats or team emails unless another source also reports them. Empty: none excluded. |
| `LINK_SIGNING_KEY` | development value; **required in production** when email is on | Signs unsubscribe links and keys the blocklist hash. At least 32 random characters. |
| `WEBHOOK_ENCRYPTION_KEY` | development value; **required in production** for chat channels | Fernet key (`python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"`). Several, comma-separated, to rotate: the first encrypts. |
