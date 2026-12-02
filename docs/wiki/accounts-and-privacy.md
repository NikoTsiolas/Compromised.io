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
