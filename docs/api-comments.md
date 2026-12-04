# API contract: comments on an incident (2026-12-03)

Branch `claude/comments-api`, made from `mvp` at `eaf8a94`. This contract is for the web session to
build against. It adds to the existing API and changes nothing that is already there.

The rules come from Niko on 2026-12-03 (`docs/wiki/accounts-and-privacy.md`, "Comments allowed,
2026-12-03"):
- comments are for signed-in readers only;
- "we should have no links at all";
- "a warning at each … comment section";
- "absolutely no personal details".

He also accepted that comments are text only, that links, email addresses and phone numbers are
refused automatically, that every comment is held until he approves it, and that every comment
has a report control. He is the only moderator.

Ruled out: replies and threads, votes on comments, mentions, editing after posting, images, and
rendering any link.

Conventions are those of `docs/api-incident-substance.md`: times are UTC ISO 8601 with `Z`; every
field is always present; and as with reactions, only the web app's server calls the routes that
change something.

## 1. What is stored

Table `comments` (migration `024_comments.sql`):

| Column | Meaning |
|---|---|
| `id` | The comment's number. |
| `event_id` | The incident it is on. |
| `account_id` | The author's account. It is never returned by the API or printed by the review command. |
| `body` | The text, tidied (section 3). At most 1000 characters and 20 lines. |
| `shown_name` | The name shown: the author's display name when they posted, or "Anonymous". |
| `posted_at` | When it was posted. |
| `state` | `held` (waiting for review), `approved` (public), `rejected` (never shown) or `removed` (taken down after being public). |
| `decided_at` | When Niko last decided on it. |

Table `comment_reports` holds one row per reader per reported comment: `comment_id` and
`account_id`. That pair is all that is kept, and it exists only so the same reader can't report
the same comment twice.

Nothing else is stored: no IP address, device, browser or location. Both tables are deleted with
the author's or reporter's account and with the comment. When an author deletes their own
comment, its row is deleted. The account export (`GET /v1/account/export`) gains a `comments`
list of the reader's own comments: `id`, `event_id`, `headline`, `text`, `name`, `posted_at` and
`state`.

When incidents are regrouped (`pnpm db:rebuild-groups` or the regroup), comments follow
incidents that are joined. When an incident is split, they stay with the part that keeps its
address, like reactions do. The dry run says so for every split.

## 2. Routes

### `GET /v1/events/{id}/comments?limit=20&after=<id>`

This route is public. A redirected incident id answers for the incident it now points to. With a
signed-in reader's session (sent by the web server, as for the event page) the answer is
`Cache-Control: no-store`. Without one it is `public, max-age=60`.

```json
{
  "total": 3,
  "comments": [
    {"id": 12, "name": "Sam", "text": "Changed my password, thanks.", "posted_at": "2026-12-03T10:00:00Z", "state": "approved", "mine": false}
  ],
  "next": 12,
  "waiting": [
    {"id": 15, "name": "Anonymous", "text": "…", "posted_at": "…", "state": "waiting", "mine": true}
  ],
  "notice": "Comments are checked before anyone else sees them. …",
  "max_length": 1000
}
```

- `total` is the real count of approved comments on the incident.
- `comments` lists approved comments, oldest first, `limit` at a time (at most 50). For the next
  page, pass `after` the `next` value. `next` is null on the last page.
- `waiting` lists the signed-in reader's own comments on this incident that are still held. It is
  empty when no one is signed in. No one else ever sees them. Show each one as "Waiting to be
  checked". Comments that were rejected or removed are not returned, even to their author.
- `mine` is true on the reader's own comments, so the page can show a Delete control on them.
- `notice` is the warning text to show beside the comment box (section 4). `max_length` is the
  character limit.

### `POST /v1/events/{id}/comments`

Body: `{"text": "…", "anonymous": false}`. This is the only body allowed: any other field is
refused, and there is no parent, image or link field. Posting needs a session and the forgery
token (`X-Compromised-Session`, `X-Compromised-CSRF`).

| Answer | When |
|---|---|
| `201 {"comment": {…, "state": "waiting", "mine": true}}` | Stored and held for review. |
| `401` | Not signed in. |
| `403` | The forgery token is missing or wrong. |
| `404` | There is no such incident. |
| `422 {"detail": "<plain reason>", "rule": "<rule>"}` | The text was refused (section 3). Show `detail` beside the box. Nothing is stored. |
| `422 {"detail": "This request is not one this service accepts."}` | The body is not the shape above. |
| `429 {"detail": "<plain reason>"}` | Posting too fast: more than 3 comments in 10 minutes or 20 in a day, or already 5 comments waiting for review. |

`anonymous: true` shows "Anonymous" even when the reader has a display name. A reader with no
display name is always "Anonymous". The name is fixed when the comment is posted.

### `POST /v1/comments/{id}/report`

This needs a session and the forgery token. It answers `202 {"reported": true}`. A reported
comment goes back to `held`, so it disappears from the public list until Niko decides again.
Each reader can report a comment once: a second report from the same reader is answered `202`
and changes nothing, even after Niko approves the comment again. The answer is `404` when there
is no public comment with that id, or when the reader is its author.

Every comment needs a "Report" control. A report needs no reason: there is no field for one.

### `DELETE /v1/comments/{id}`

This needs a session and the forgery token. The author deletes their own comment, in any state,
and the answer is `204`. Anyone else gets `404`.

### Rate limits

The three routes that change something share the per-reader engagement budget (30 a minute),
on top of the per-account posting limits above.

## 3. What a comment may say

Comment text is untrusted. The filter is `api/src/compromised/comment_text.py`, and its rules are
public. Before checking, it folds look-alike letters from other scripts, full-width forms,
accents and spelled-out digits to their plain forms, and joins letters written one at a time
("e x a m p l e"). When in doubt it refuses.

| `rule` | Refused | Plain reason shown |
|---|---|---|
| `empty` | Nothing but spaces. | Write something before posting. |
| `length` | More than 1000 characters or 20 lines. | Keep a comment to 1000 characters and 20 lines. |
| `hidden` | Control or format characters: zero-width spaces, direction overrides, soft hyphens. | Remove the hidden or special characters and try again. |
| `markup` | HTML tags, HTML entities, Markdown link syntax, template braces. | Comments are plain text: no HTML, formatting code or link markup. |
| `email` | An `@` anywhere (addresses and @ names), or "(at)" or "[at]". | Comments can't include email addresses or @ names. |
| `link` | Any URL scheme ("https", "hxxp", "magnet:"), "www", a domain ("example.com", "bit.ly", "t.me"), a disguised domain ("example dot com", "example[.]com", "example (dot) com", "example . com", "put a dot before com"), "slash slash", an IP address, ".onion". | Comments can't include links or web addresses, even written out like "example dot com". |
| `number` | Seven or more digits in a row, also with spaces, dots, dashes, brackets or "+" between them, or as words ("five five five …"). Dates (2026-12-03, 03/12/2026), CVE numbers, amounts with commas (1,200,000) and version numbers (4.2.1) are allowed. | Comments can't include phone numbers or other long numbers. Dates, CVE numbers and amounts like 1,200,000 are fine. |
| `personal` | A street address ("42 Acacia Avenue"), "I live at", a UK postcode, an IBAN, a crypto wallet, any long run of mixed letters and digits (keys, tokens), "DM me", "contact me", "message me on Telegram", "my email", "my number". | Comments can't include personal details: no home addresses, postcodes, account or wallet numbers, and no asking people to contact you. |

What the filter can't catch, such as a person's name or a story that identifies someone, is why
every comment is also held for review.

When a comment is stored, its text is tidied: line endings become `\n`, runs of spaces and tabs
become one space, spaces at the ends of lines are dropped, and there is at most one blank line in
a row.

## 4. The contract for showing a comment

- **Show it as text only.** Put `text` in a text node, with line breaks as `<br>` or
  `white-space: pre-line`. Never use it as HTML or Markdown, never put it in an attribute, a URL or
  a `title`, and never let the browser or a library turn anything in it into a link. The filter
  refuses links, but this rule doesn't depend on the filter.
- `name` is also plain text: either the reader's display name, which is already limited to
  letters, digits, spaces and `.'-`, or "Anonymous".
- Show `notice` beside every comment box, every time, not only once. The API sends it so the
  wording is set in one place.
- Show a Report control on every public comment, and a Delete control on the reader's own.
- When the reader is signed out, show the comments with a "Sign in to comment" prompt in place
  of the box.
- Don't present comment counts or comments as Compromised's own advice.

Warning text (Claude's draft, 2026-12-03, not yet reviewed by Niko), returned as `notice`:

> Comments are checked before anyone else sees them. Don't share personal details, yours or
> anyone else's: no names, email addresses, phone numbers, home addresses or account details.
> Links aren't allowed. Never post a password or a code you were sent. Comments are other
> readers' views, not advice from Compromised.

## 5. What comment text is never used for

Comment text is never given to the AI. It never feeds verdicts, scores, trust status, matching,
grouping or search, and it never appears in the event's own fields. A test
(`test_nothing_that_feeds_the_ai_verdicts_scores_or_matching_reads_comments`) fails if any
pipeline, verdict, matching or enrichment module starts reading comments.

## 6. Review: a command on Niko's machine

Niko reviews comments with these commands:

```
pnpm comments:review                  list waiting comments, oldest first, with the incident and the number of reports
pnpm comments:review approve 12 13    make them public
pnpm comments:review reject 14        never shown
pnpm comments:review remove 9         take down a public comment
```

There is no moderation route on the API at all. The command connects to the database with the
credentials in `.env`, which only Niko holds, so the proof that it is him is access to the
database. No sign-in, admin role or token has to be built, and nothing on the public API can be
guessed or attacked. The command never prints the author's account or email address, only the
name they chose to show. Comment text is printed with every control character escaped, so a
comment can't move the cursor, clear the screen or change the terminal title.

What it costs: Niko reviews in a terminal. A review page can be added later behind its own strong
sign-in if he wants one.
