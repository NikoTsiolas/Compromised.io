# Accounts and privacy

Written for Niko on 2026-12-01, when accounts were built (issue #24; the technical record is in [Stack and hosting](stack-and-hosting.md), "Accounts as built"). Plain language: what Compromised keeps about a person who signs in, for how long, what it never keeps, what the privacy notice and the sign-in screen must say, and what is left for you to do. Every number here is a decision Claude made while you were away; any of them can change.

## Why there are accounts at all
2026-12-01: you decided "we should definitely have accounts", for one purpose: remembering the services a reader uses, so the site can show the incidents that involve them (My services and the curated feed) and, later, email them. Nothing else. There are no passwords, profiles, names, comments or payments. Everything on the site can still be read without signing in.

## What is kept, and for how long

| What | Why | How long |
|---|---|---|
| The email address | To send sign-in links (and, later, alerts if the reader turns them on) | Until the reader deletes their account |
| The date the account was made | Shown in the reader's own export | Until the account is deleted |
| The services the reader chose (from our list, or names they typed) | The whole point: their curated feed | Until they remove them or delete the account |
| Sessions: one per browser they are signed in on, with when it started, when it was last used and when it ends | To keep them signed in, and so they can see and end sessions | 30 days after last use, 180 days at most; ended at once by signing out or deletion |
| Sign-in links not yet used | To check a link when it is opened | 15 minutes to use; the record is deleted a day later |

Sessions and links are stored scrambled (a one-way fingerprint of a random code), so even someone holding a copy of the database could not use them to sign in.

The site also keeps one cookie in the reader's browser while they are signed in, and a second one for 15 minutes while a sign-in link is on its way. Both are needed for signing in to work (no consent banner is needed for strictly necessary cookies under the EU and UK rules; this is a summary, not legal advice). No advertising or tracking cookies exist.

## What is never kept
- No password, ever.
- No name, phone number, postal address or payment details.
- Not the reader's internet address or browser details with their account. (The rate limiter counts requests per address in memory for a minute or an hour and forgets them; it never ties them to an account.)
- No email address, sign-in link or service name in any log. A test checks this on every change.
- The lookup page still stores nothing about what a reader types, signed in or not.
- The curated feed is never kept by any cache, so one reader's list cannot be shown to another.

## Who else sees it
- **Resend**, which sends the sign-in emails: it receives the address and the email's text (the link). Resend keeps its own sending logs; check how long in its dashboard and name it in the privacy notice as a processor.
- **Railway**, which hosts the database: it stores everything above on your behalf.
- **Vercel**, which hosts the website: it passes the session cookie between the browser and the API but stores nothing about accounts. The sign-in link's secret part is never sent to Vercel (it stays in the browser).
- Nobody else. Nothing is sold or shared.

## What the reader can do
- See where they are signed in, and sign out any of those sessions.
- Download everything kept about their account as a file ("Download my data").
- Delete their account: the address, services, sessions and any unused sign-in links are removed at once. Both downloading and deleting need a sign-in within the last 10 minutes, so a computer left signed in cannot be used for either.

## What the privacy notice must say
Before turning on sign-in, publish a privacy notice (a page on the site) that says, at least:
- Who runs the site and how to contact you (an email address for privacy questions).
- What is kept (the table above), why, and for how long.
- That the address is used only to sign in (and, once built, for alerts the reader turns on), never for marketing, never sold.
- Who processes it for you: Resend (email), Railway (database), Vercel (website).
- The reader's rights: to see, download, correct and delete their data (download and delete are on the account page; they can email you for anything else), and to complain to their data-protection authority.
- The legal basis if you serve readers in the EU or UK: providing the service they asked for.
- That there are only necessary cookies, and what they do.
- Where the data is held (the regions you pick on Railway and Resend) and how long Resend keeps its logs.

## What the sign-in screen must say
The design session (issue #23) builds this screen. It must say, near the email field:
- What the address is for: "We use your address only to send sign-in links. No password."
- What an account does: it remembers the services you choose so we can show incidents that involve them.
- A link to the privacy notice.
- After sending: "Check your email." It must not say whether the address already has an account (the site deliberately cannot tell either way).

The email itself (already written, in `api/src/compromised/accounts.py`) says what it is, that the link works once and stops in 15 minutes, and that it can be ignored if the reader did not ask to sign in.

## What you need to do
1. **Make a Resend account** (resend.com) and **add your sending domain**, ideally a subdomain such as `mail.yourdomain.com`. Resend shows the records to add.
2. **Add those records at Cloudflare** (DNS): the SPF and DKIM records Resend lists (copy them exactly), set to "DNS only" (grey cloud; Resend's documentation says proxying stops verification). Then add a DMARC record (Resend's documentation has one to start with). Verification usually takes minutes, up to 72 hours.
3. **Make an API key** in Resend with sending access only, and put it in Railway's API service as `RESEND_API_KEY` (never in a file). Also set `MAIL_PROVIDER=resend`, `MAIL_FROM=Compromised <sign-in@your-sending-domain>` and `SITE_URL=https://yourdomain.com`. The README's production checklist has the lines.
4. **Write and publish the privacy notice** before switching sign-in on (the section above lists what it must say).
5. **Decide retention for unused accounts.** Today an account is kept until its owner deletes it. You might choose to delete accounts not signed in for, say, two years, after a warning email. Not built; tell Claude your choice.
6. Optional: decide whether readers in the EU or UK need anything more (for example, a named representative); this page is not legal advice.

Until steps 1 to 3 are done, sign-in stays switched off on the live site and everything else works as before.

## Views and likes, 2026-12-02
Built on branch `claude/incident-substance-7bcc39` (not merged on this date; contract in `docs/api-incident-substance.md`). Plain language, what is kept:

| What | Why | How long |
|---|---|---|
| A number per incident: how many times its page was viewed | Shown on the page and in lists as a real count | As long as the incident |
| For each like: which account liked which incident, and when | So a reader can like an incident once and take it back, and so the page shows the count | Until the reader takes the like back or deletes their account; it is also removed if the incident is |

What is never kept about a view: not the reader's internet address, not their browser details, not their account, not a cookie. To avoid counting the same reader twice, the API keeps in its own memory only, for 30 minutes, a scrambled fingerprint (a keyed one-way hash) of address, browser details and incident, under a random key made when the API starts and never written down; a restart forgets everything. Bots, search crawlers and link-preview fetchers (the services that draw a preview when a link is pasted into Slack, WhatsApp and the like) are not counted. Neither the address nor the browser details appear in any log; a test checks this.

Likes need a signed-in reader (the same session and request-forgery protection as My services). Signed-out readers see the count. A reader's likes are in "Download my data" and are deleted with their account. Views and likes are limited to 30 a minute per reader (`RATE_LIMIT_ENGAGEMENT_PER_MINUTE`).

The signed-out "for you" feed (`POST /v1/feed/for-services`) takes the reader's list of services in the request and keeps nothing: like the lookup, the names are not stored, logged or cached.

For the privacy notice: add the like row to "what is kept", and one line saying page views are counted without recording who viewed.

## Reactions, ticked steps, display name and share links, 2026-12-02 (round 2)
Same branch, after Niko's answers of 2026-12-02. Supersedes the likes row above: likes became reactions (existing likes became "Useful").

| What | Why | How long |
|---|---|---|
| For each reaction: which account gave which reaction (Useful, Not useful, Thanks, Surprised, Angry, Done) to which incident, and when | One of each kind per reader; the page shows the counts to everyone, never who | Until taken back or the account is deleted |
| For each ticked step: which account ticked which step of which incident, and when | So the page and "My services" remember progress ("3 of 5 done"); each step shows how many readers ticked it, as a number only | Until unticked or the account is deleted |
| An optional display name the reader types (1 to 40 letters, numbers, spaces, dots, apostrophes or hyphens; never an email address or link) | Shown on the reader's share links unless they share anonymously | Until they remove it or delete the account |
| For each share link: a scrambled fingerprint of its random code, the incident, the sharing account, whether it is anonymous, when it was made and when it ends (90 days unless chosen, at most a year) | So the link can say who shared it; the link itself carries nothing personal | Until it ends; deleted with the account |

The share link's address holds only a random code. Opening it shows the incident, its verdict, steps and sources, and the sharer's current display name (or nothing if anonymous or unset). Changing the name changes what every link shows; deleting the account deletes the links. Signed-out readers share the plain incident link. All of the above is in "Download my data" (share links listed without their codes, which are not stored) and is deleted with the account.

For the privacy notice: add these rows, and that a display name is shown publicly on share links the reader makes by name.

## Email alerts and teams, 2026-12-02
Built on branch `claude/email-and-teams-42619a` (contract: `docs/api-email-and-teams.md`) after you moved email and workplaces into version 1. Decisions Claude made while you were away, each changeable:

**Email for one reader**
- Alerts and the weekly digest both start **off**. The page above promised the address is used "only for alerts the reader turns on", so nothing is emailed until they switch it on. Turning alerts on never emails about older incidents.
- New things kept, until the account is deleted: whether alerts and the digest are on, when alerts were last turned on, a random id used only inside unsubscribe links, and which incidents the reader was alerted about at which verdict (so the same alert is never sent twice; shown in their export).
- Every email, until it is sent: the address and the words, in an outbox. Once sent (or given up after 5 tries) the address and words are wiped; a bare record that "this email was sent" stays so it cannot be sent again.
- Every email has a one-click unsubscribe (the standard List-Unsubscribe headers that Gmail and Yahoo require of bulk senders, and a link) that works without signing in. No images, no tracking pixels, no tracked links; every link goes to our site. Organisation logos were left out on purpose: a remote image tells its server when the email was opened, which is what a tracking pixel does.
- Resend, already named as a processor, now also receives alerts and digests (address and text).

**Teams**
- A team keeps: its name, its tools, its members (accounts, with role and the date they joined: nothing about what any member did or read), its chat channels (the webhook address, encrypted; it is a secret that lets anyone post into that channel) and its colleagues' addresses for the weekly email with when they were invited and confirmed.
- No record of who invited whom.
- A colleague's address gets exactly one email, the confirmation, and nothing more until they confirm. The email has a "this wasn't me" link: it removes the address from every team and blocks future invitations. For the block only a keyed fingerprint of the address is kept (it cannot be turned back into the address without the site's secret key), forever, because that is what the person asked for.
- To stop the site being used to send unwanted email: an address gets at most 3 invitations in 30 days from all teams, a team can invite 20 addresses a day, an account 20 a day, and a team's name may not contain a web or email address (it appears in the invitation). For counting, a keyed fingerprint of each invited address and the time is kept for 30 days.
- Export: a reader's export now includes their email settings, the alerts they were sent, and their teams (name, role, date joined, tools, and how many channels and colleagues' addresses the team has). Webhook addresses and colleagues' addresses are left out: they are not the reader's own data.
- Deleting an account: memberships, email settings and alert records go with it, and the reader's own address is removed from any team's weekly email. For a team the reader owned alone, ownership passes to the member who joined earliest; a team with no other member is deleted with everything in it. (This was your stated pick.)
- Slack and Microsoft receive what we post into a team's channel (headline, verdict, the matching tool, a link): the privacy notice should name them as recipients chosen by the team, not processors of readers' data.

**Ransomware.live (your decision)**
Ransomware.live's data is licensed for personal, non-commercial use only. A team is a workplace, so by default every team view and delivery (chat posts, the team email, the admin summary) leaves out incidents known only from Ransomware.live; an incident another source also reports is included. One setting changes it (`TEAM_EXCLUDED_SOURCES`; empty includes everything). Whether to keep this, or to ask Ransomware.live for a commercial licence, is yours to decide. Reader alerts and digests (personal use) are unaffected.

**What the privacy notice must add**
- That email alerts and the weekly digest are sent only if the reader turns them on, and how to stop them (the link in every email, or the account page).
- What a team keeps (above), that team owners see members' addresses, and that colleagues are emailed only after confirming their own address.
- That team posts go to the Slack or Microsoft Teams channel the team chose.

**What you need to do** (in addition to the steps above)
1. Give the **worker** service on Railway the same email settings as the API (`MAIL_PROVIDER`, `RESEND_API_KEY`, `MAIL_FROM`, `SITE_URL`): the worker sends every alert and digest.
2. Make a `LINK_SIGNING_KEY` (32 or more random characters) and put the same value on both services. Never change it: every unsubscribe link already sent depends on it.
3. For Slack and Teams channels, make a `WEBHOOK_ENCRYPTION_KEY` (the README shows the one-line command) and put the same value on both services. Without it, chat channels stay off.
4. In Resend, leave open and click tracking off for your sending domain.
5. Consider `MAIL_FROM` = `Compromised <hello@your-sending-domain>`: it now sends alerts as well as sign-in links.
6. Decide on Ransomware.live for teams (above).

### Decided, 2026-12-02
Niko confirmed (relayed by the lead session) the picks above: alerts at once only for Act now or Worth checking, everything else in the weekly digest, and the same rule for Slack and Microsoft Teams posts; any signed-in account can create a team and invite colleagues by email, owner and member roles only; team delivery leaves out incidents only Ransomware.live reports until he has asked them for permission, kept as a setting (`TEAM_EXCLUDED_SOURCES`); everything is free at launch, teams included, with no billing or plans. This settles "Ransomware.live (your decision)" above for now. The remaining caps (10 teams per account, 200 tools and 3 channels per team, the invitation and posting limits) are abuse and resource limits, not plan limits; as of `b06f0bd` they are constants in `api/src/compromised/teams.py` and `team_api.py`.

### Comments allowed, 2026-12-03
On 2026-12-03 Niko reversed the 2026-12-01 position that there are no comments. His rules: "we should have no links at all", "a warning at each … comment section", "absolutely no personal details", and signed-in only ("Yes, absolutely, sign in only"). He accepted Claude's further recommendations: text only; links, email addresses and phone numbers refused automatically; every comment held until approved; a report control on every comment. What may be stored for a comment was set by Claude in the brief on this date, not reviewed by Niko: the text, the incident, the author's account, the display name or "Anonymous" as shown, the time, and its review state. No IP address or device detail is kept with a comment, comments are deleted with the account, and comment text is never given to the AI.
