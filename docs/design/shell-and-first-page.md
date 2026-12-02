# The shell, first page and incident page (#23)

**Date and branch:** 2026-12-02, on `claude/ticket-18-incident-log-0afe47`.

**Brief:** built on the principles the owner agreed on 2026-12-01; see `docs/wiki/product-and-audience.md`, "Rethink from first principles". The work followed Impeccable's new-work playbook. The direction was pinned whole by the owner's words, so no roll was made; the contract is in `web/.impeccable/surfaces/app-page-tsx.md`. The build was code-led, with tests written first for behaviour.

**Screenshots:** `checkpoint/23/` holds 1440, 1920 and phone, each on white and on a warm ground. The warm ground is used only for those screenshots.

## What was built

### Shell (`web/components/shell`)
- A left menu on its own light ground, the current place held in the page's ground, and Sign in at its foot. Its places are:
  - Home and Everything;
  - Themes: Data breaches, Ransomware, Being exploited, Update now, Scams and warnings, Research;
  - My services, Trends, Terminology and About.
- The owner's lockup is centred over the content, with search at the top right.
- The content uses the whole width beside the menu, up to 1560px.
- On phones, the Bencho tab bar holds Home, Everything, My services and Trends. Its last item, Menu, opens every place and the theme switch in a sheet.

### First page (`web/components/home`)
- The featured incident is large, with its kind and headline on a flat dark band over the picture's foot.
- Latest sits beside it: five small picture-and-title rows.
- Below a hairline come rows by theme: Affects services people use most, Update now, Being exploited.
  - On a desktop they page by three with previous and next; on a phone they swipe.
  - Each incident shows once on the page.
- No globe, calendar or charts.

### Every post's four answers (`web/lib/post.ts`)
Every post reads its answers from one file, in this order:
1. What happened.
2. Who is affected.
3. How sure we are, in the API's trust wording; there is never a number on a post.
4. What to do: either "What to do, from the source", or "General guidance" with its caution, which always shows: "AI-assisted general advice for this kind of incident, not from a source. Check it before you act on it."

When #22 sends `headline` and roles, only that file changes.

### Incident page (`web/components/event`)
- The page opens with the kind and who, the headline, when it was first reported and how many reports, then the picture with its credit.
- The four answers follow as rows:
  - How sure we are explains the trust wording in place, links every outlet, and shows the evidence confidence with How we score one click away.
  - With no advice, What to do says "No source has said what to do yet."
- Then the timeline, how it happened, and the technical details.
- The actions are held in view beside the record: Watch, Share, Copy a plain summary, Open the sources, and Report a problem.
- Report a problem is a real endpoint:
  - `POST /v1/reports` (migration 014) stores the event, one of five reasons and an optional note of up to 500 characters;
  - nothing about the reader is stored, and the response is never cached;
  - it uses the lookup's per-reader budget.

### Share previews
An incident's description is its summary, then how sure we are, then what to do when a source says. There is no publisher photo on the share card.

### Other pages
- **Trends:** the globe, calendar, chart, companies and sources. The counting rule is said once. Choosing a day or a place lists its incidents. Attacker dots are gone.
- **Terminology:** 15 entries kept as data in `lib/terms.ts`. Each term and CVE number in running text is explained in place by hover, keyboard or tap.
- **Everything and the theme pages:** cards in up to four columns.
- **My services:** the browser's watch list until accounts arrive; with an empty list, a calm prompt.
- **Sign in and About:** calm pages.
- **Old addresses:** they redirect to their new places.

## Mobbin references
- **Perplexity web:** Discover; a thread with its sources rail; the signed-out home. These gave the light left rail of icon-and-word rows, the profile pinned at its foot, the content on the page's own ground, and rows of three image cards.
- **Perplexity iOS:** Discover, full-width image posts with the title and a line under them; the bar at the foot. These gave the phone feed and the bottom bar.
- **Essos (the owner's reference image):** the featured post with its headline over the picture, Latest beside it, and titled rows with previous and next.
- **From the reduction round, still in force:**
  - Bluesky and Buffer: text before media;
  - incident.io: sources as one line of state;
  - Linear: one quiet control style.

## Bencho and shadcn
- **Bencho Pro:**
  - Tab bar, now the phone menu with a sheet;
  - Race bars (Companies hit most, on Trends);
  - the incident globe and calendar (on Trends).
- **Bencho MIT:** Action node, which stays on full posts in search and lookup.
- **Not used:** the nearest Bencho blocks for a disclosure or a carousel (Expand card, Day agenda) are made to perform; a plain scroller with buttons fits better.
- **shadcn (Base UI):**
  - Popover, for term explanations and the report form;
  - Sheet, for the phone menu;
  - Dialog, for the map, on Trends.

## Calls made while the owner was away (each can be overruled)
1. **Featured rule** (`lib/featured.ts`, with the seam for #24): among incidents in which an organisation was itself hit, within 48 hours of the newest, the one with the most independent sources. A picture breaks a tie, then the newest.
2. **The featured headline sits on a soft dark fade over a covering photo, as the direction contract says.**
   - It is a legibility shade, not decoration: at least 80% ink behind the words, so white text keeps AA over a white photo. The owner banned gradient washes used as colour.
   - With no photo covering the frame (a logo shown whole, or the organisation's mark), there is no fade, and the headline stays at the frame's foot in ink.
   - A picture too small for its frame, or more than 1.5 times off its shape, is shown whole on the neutral ground.
3. **"Affects services people use most"** means incidents at organisations the catalog knows by their mark. It will become "For your services" with #24.
4. **My services shows this browser's watch list until accounts arrive,** which keeps the old Watching feature working.
5. **Report a problem became a real endpoint** rather than a dead button.
6. **Each incident shows once on the first page.**
7. **Everything, the themes and My services use the first page's cards.** Full posts with picture stepping remain in search and lookup.

## Contrast (WCAG AA)
- **Ink:** 18.9:1 on white and 16.9:1 on warm.
- **Ink-2:** 11.2:1 and 10.1:1.
- **Ink-3:** 6.2:1 and 5.6:1, and at least 5.0:1 on the menu's ground.
- **Claim red:** 4.92:1 on white. On the warm ground it is a step darker (#C81F1F), at 5.13:1, and 4.61:1 on the warm surface.
- **White text on the featured fade** (80% ink or more behind the words): at least 7.5:1.

## Joined with #22, #24 and #20 (2026-12-02)
The four branches were joined on this one, on the owner's word ("Yes, merge and join").

**Migrations:** `014_incident_truth`, `015_accounts` (numbered 014 on its branch) and `016_reports` (014 on this branch until the join). A database at 013 migrates cleanly to 016. A development database that already applied a branch's own 014 runs it again under the new number; only per-session test databases were in that state.

**Incident truth (#22) on the pages:**
- An incident is named by its headline everywhere. The API's `incident_name` and `CATEGORY_NOUNS` are gone; the globe's and calendar's lists use the headline.
- "Who" comes only from the roles' victims. With none, a post says nothing about who was hit; the incident page says "No source says an organisation was hit." and, for a flaw, what the reports concern ("Windows, made by Microsoft").
- The incident page lists each victim with the source's own words and its publisher. An attacker's claim says the attackers named them.
- The kind is the event type ("Research", "Data breach").
- The globe, the calendar and `hit-counts` count `storage.hit_incidents` over `widgets.period`, so every total is the sum of its parts. The compact globe card that dropped places no longer exists (the reduction removed it); the map lists every place.
- The CISA chart carries the API's date-basis sentence.
- The Okta story is the browser test case (`e2e/incident-truth.spec.ts`).

**Accounts (#24), designed:**
- **Sign in:** one field, what the address is for, one button; then "Check your email", which never says whether the address has an account. After Pi's and VEED's email step and Miro's and Netflix's "Check your email" (Mobbin), without their boxes.
- **My services, signed in:**
  - the reader's services as pills to remove, and a field that suggests catalog names;
  - the curated feed as the first page's cards;
  - the account (where it is signed in, sign out, download, and delete behind a disclosure that says it cannot be undone).
- **My services, signed out:** this browser's watch list and a calm offer to sign in.
- **First page:** a signed-in reader with three or more incidents involving their services gets "For your services" in place of "Affects services people use most"; everyone else sees the general rows. The featured incident stays the same for everyone.
- **Menu:** its foot reads "Your account" while a session cookie is present.
- **About:** gains "Accounts: what we keep", a plain summary of `docs/wiki/accounts-and-privacy.md`. It is not the privacy notice the owner must publish before sign-in is switched on.
- `/account` redirects to `/sign-in`.

**Logos (#20) on the light tiles:**
- A post's tile asks Brandfetch for a logo's dark version (`theme/dark`); the old dark cards keep the light one.
- Juniper, Office and Windows are never asked for (`WRONG_AT_BRANDFETCH` in `lib/logos.ts`); they show the Simple Icons mark or the name.
- Attacker claims show the name, never the logo.

**Calls made (each can be overruled):** the curated row's threshold of three; the session-cookie hint in the menu; the summary on About; the dark logo variant.

## The incident page in sections, and pictures when there is none (2026-12-02)

The owner, voice-dictated: "this section is too bland, not informative ... we should have it sectioned for recommended action, if they are affected, etc." and "work on better images for when there is none, as well as if a company is affected have their logo in the description". The reference was a Gamma (NFT marketplace) item page. We took its anatomy, not its look: one visual anchor, one primary action, facts chunked into named sections between hairlines, and the details as small tiles to scan. Mobbin holds Gamma's presentation app but not its marketplace, so its peers with the same anatomy were the references: Contra's product page (one dark button, then labelled groups), Relevance AI's agent page (a fact stack with Show more) and Skillshare's product page (a picture with one action panel). Bencho's blocks are playful motion pieces, and none suited a calm record, so none were used.

**The page, top to bottom** (`components/event/event-view.tsx`):
- **Left, held in view on a desktop:** the picture, then "Affects" with the logo and name of each organisation hit ("Concerns" for a product).
- **Right, in order:**
  1. The kind and the evidence label ("Breach · Reported by 3 news outlets"). A tick appears only when the organisation itself confirmed it (the verifier's "Confirmed by the company").
  2. The publisher's headline.
  3. One plain sentence on who was hit ("1Password was hit by a data breach.", or "No organisation is named as hit.").
  4. One primary action.
  5. Up to four facts, each led by its icon: first reported, latest report, whether the organisation has said anything, and whether it is being exploited or investigated.
  6. The sections: Are you affected?, Recommended action, What happened (Show more past five lines), At a glance, Timeline, then Technical details when a CVE is named.

**Changed from the coordinator's plan, and why:**
- **The primary action is "Watch \<organisation\>"; with no organisation, "Read the first report".** A recommended step is advice to read, not something a button can do. Watch is the one thing a reader does with an incident here, so it is not repeated under the picture.
- **The picture frame is 4:3 on a desktop and 16:10 on a phone, not square.** Publishers' pictures are wide (16:9 to 1.91:1). A square frame letterboxed every one, and cover-fitting cut wordmarks.
- **No bottom action bar on phones.** The site's tab bar already sits there, and the primary button is in the first screen under the headline.
- **"Report a problem" moved under the timeline** ("Something wrong with this incident?"). It is rare, it belongs where a mistake is noticed, and it let Share and Copy a plain summary fit one row on a phone. The "Open the sources" button went, because the timeline is a section of the page.
- **"How it happened" became tiles:** the attack method and the named group sit in At a glance.

**At a glance** (`components/event/event-view.tsx`, `Tile`): type, evidence confidence (0–100, with How we score), sources (outlets and reports), CVE (with its explanation and a Terminology link), how it worked, and the named group. Each tile shows only when the data holds it. Two tiles could not be filled because the API sends neither field for an incident: **country** and **what data was involved**. They are left out rather than invented.

**Are you affected?** (`components/event/affected.tsx`):
- Lists who a source says was hit, with the logo and the source's own words. With no one hit, it says what the reports concern.
- Signed in, it says whether that organisation is among the reader's services (`GET /v1/account/services`). Signed out, it says whether this browser watches it.
- It never says a reader is affected, compromised or exposed.

**Logos in the text** (`components/event/logo-chip.tsx`): the organisation's first mention in What happened, the status sentence, Affects and the victims list wear a small round logo. Only the organisation the logo belongs to wears it, and only when the roles say it was hit or is the product or its maker (`organisationInvolved` in `lib/post.ts`). A reporter (Okta, describing research) never does.

**Pictures when there is none** (`components/posts/post-picture.tsx`, `components/posts/type-motif.tsx`), everywhere a post shows a picture:
1. The organisation's logo, whole, on the light ground: larger than before (an equal area of 26% of the tile's width, 34% on the incident page), with its name under it where the tile is large enough. It is never wider or taller than its tile.
2. Without a logo, the name, or the kind of event when no organisation was hit, over a quiet hairline motif for that kind:
   - **records** (a ruled ledger): a breach, a claim or a supply-chain attack;
   - **blocks**: ransomware or an attack;
   - **flaws** (a field of points, one ringed): a flaw, its exploitation or a patch;
   - **reading** (rings from one point): research, commentary, announcements, and law or policy.

   The variation comes from the incident's id, so a tile is stable. The motifs avoid rounded bars, which read as a loading skeleton. There is no stock art, gradient or glow.

**What the "blank grey tiles" were:** logos drawn small and pale on the grey ground (WordPress's padded wordmark, Apple's icon at 18% of the tile), and, in a development server with a stale CSS cache, logos with no size rules at all, overflowing and cut. Both are fixed: the size rules now carry their own `max-width`/`max-height`, and logos are larger.

**Cropped logos in Latest:** the cut 1Password was The Hacker News's picture, a wide logo graphic cover-fitted into a 4:3 thumbnail. Latest thumbnails are now 16:9, the shape of publishers' pictures. The incident page's picture shows any photo whole unless it nearly fits its frame.

**Not done:** Watch on the incident page still keeps the organisation in this browser's list, even when signed in. Adding it to the account's services needs the account page's CSRF form, so for now the section links to My services.

Screenshots: `docs/design/checkpoint/incident-sections-*.png`.

## The incident page as a header and tabs (2026-12-02, later)

The owner turned down the sectioned page: "hate this. have it as tab or something … be more
professional". The critique agreed with the coordinator's reading:
- Seven sections of equal weight in one narrow column meant nothing was primary, and it took a long scroll to learn little.
- The picture's column was a tall void under a 4:3 tile, so the record used half the screen.
- Empty states had whole titled sections ("Recommended action" over one grey sentence).
- "At a glance" was boxed tiles with an orphan on the second row.
- Monospace dates with "GMT+1" sat in sentences.
- The publisher's byline opened "What happened" ("Written by: … Introduction …").
- A ring pattern sat behind the word "Research".

References (Mobbin): incident.io's incident (title, then underline tabs, then the body), Stripe's
payment detail (aligned label and value rows), Jasper's product page (metadata in one row under the
title). We took their density and alignment, not their look. Nothing from Bencho: the underline
indicator is a 2px border, and a block would add motion the page does not need.

The page now:
- **Header, full width:**
  - the kind and evidence, the headline, the status sentence and the actions;
  - the picture at 340px wide, 16:9 and shown whole, beside them on wide screens (above them on narrower ones). It appears only as a real photo or the logo of an organisation that was involved. The type pattern is not used on this page.
  - Below desktop width only a photo leads; a logo alone is left to the status line's chip.
- **Key facts:** one row between hairlines: first reported, latest report, sources, evidence confidence. On a phone it is two columns, and an odd last fact spans the row.
- **Tabs:**
  - underline style: Overview · Timeline (n) · Technical, the last only when a source named a CVE;
  - each tab is a link to `?tab=<id>`, so a shared link opens on it and a reader without script still switches (the server renders that tab selected);
  - every panel is in the HTML;
  - roving focus, with arrow keys, Home and End;
  - the strip scrolls sideways on a phone.
- **Technical:** one row per CVE, each linking to its NVD record (only a well-formed identifier becomes a link).
- **Overview:** at the left, What happened and What to do. At the right, Are you affected? (only when there is someone to ask about) and Details, as aligned label and value rows: type, statement, exploitation, how it worked, the named group, CVE, and the outlets.

Changes from the coordinator's direction:
- **There is no "What to do" tab.** A source's advice is a sentence or three, and it is the answer a reader most needs, so it sits in the overview. When there is none, it is one quiet line there.
- **The key facts row holds four facts, not seven.** How it worked, the group and the CVE are in Details: in one row they wrapped into orphans, which was the very thing being removed.
- **The section headings in the overview** are small grey labels, not 18px titles: the tabs and the headline carry the hierarchy.

**Dates:** one human format: "26 Nov 2026" in the facts and "26 Nov 2026, 06:33" in the timeline. The time zone is in the time's title, not in the line, and dates are no longer monospace.

**Bylines:** trimmed when the page is displayed (`tidyExcerpt` in `web/lib/post.ts`):
- it removes a "Written by:"/"Authors:"/"By:" byline, and a leading Introduction/Overview/Summary heading;
- only a byline with its colon is cut, so "By Tuesday, attackers…" stays.

Follow-up: the summary step should drop these before an excerpt is stored.

Screenshots: `docs/design/checkpoint/incident-tabs-*.png`, at 1440 and phone width, for:
- a photo and a victim (1Password);
- no photo, with the victim's logo (Binance);
- no photo and no organisation (UNC6671 research);
- advice and a CVE (GeoServer), plus its Technical tab.

The `incident-sections-*` files are the version the owner turned down, kept for comparison.

**Without script:** a crawler gets every panel in the HTML. A human reader with script off sees the site's loading state, as on every page, because the content streams in and needs script to show. That is not new with the tabs.
