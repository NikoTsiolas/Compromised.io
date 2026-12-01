# The first page, reduced (2026-12-01)

Issues #18 and #19, branch `claude/ticket-18-incident-log-0afe47`. This was prompted by the owner's feedback on b1c1ccf:
- "do you think we have too much here?"
- "looks vibe coded"
- the teal
- the standing calendar
- the sources.

It was also prompted by an outside review he passed on. Impeccable's critique of the page, before the work, gave the punch list below. The screenshots are in `checkpoint/` (`first-card-before.png`, `first-card-after.png`, `first-screen-before.png`, `first-screen-after.png`).

## Impeccable's critique, before

The critique was run dual-agent: a design review, plus the detector on the source and on the live page at 1440×900 and 390×844.

- Score: 22/40 on Nielsen's heuristics. Consistency was 1, and aesthetic and minimalist design was 1.
- Verdict: "recognisably template-assembled; the specificity is in the copy and not yet in the layout or type".

**What it counted:**
- Control styles: eleven.
- List treatments: seven.
- Type sizes: twelve, in three weights.
- Containers: 14 kinds of framed or boxed surface, and 51 frosted elements on one page.
- The counting rule: in full three times, plus a paraphrase.
- On each card: the publisher named five times and the date twice.

**What the detector added:**
- 11px image credits over photos.
- An unbounded 132-character note under the calendar.
- Stray type sizes: 17, 18, 24 and 38px.
- No `text-wrap: pretty`.

### Punch list and what was done

| # | Finding | Done |
|---|---|---|
| 1 | The publisher's headline (24px, white on the picture) outranked the incident's name (16px in a frosted pill). | The post leads with the event's headline in 22px ink, above everything; nothing is written on the picture. |
| 2 | The score came before the evidence; the publisher was named five times. | Evidence first, in the API's own wording, with each outlet as a link to its report ("Read at"). The score left the post: it is on the incident's page as "Evidence confidence", with How we score one click away. |
| 3 | The sidebar carried Companies hit most and a 14-source status list. | The sidebar holds the view, the filters, the sort and Watching, and nothing else. |
| 4 | The rail was three framed widgets. | One overview without frames, its blocks parted by hairlines: the globe, the chart, the companies, the sources. Recently exploited left the page; the Vulnerabilities view with "Known to be exploited" is the same list, with each flaw's evidence. |
| 5 | The rule was said three times. | Said once, under the page's line of fact (`data-slot=rule`). |
| 6 | Eleven control styles. | Two (`components/log/controls.ts`). A *choice* is words, the chosen one underlined: views, filters, sort, periods. A *command* is a hairline pill: Show more, Open the map, a chip. The post's own actions are quiet words. |
| 7 | Seven list treatments. | The sidebar, the periods and the post's actions share one text treatment. The companies keep the owner's race bars (see below). The sources are one-line rows. The globe's place list went: the map has it. |
| 8 | About six nested surfaces per card (dark card, frosted pill, glass rounds, credit pill, white button, shade). | None. A plain rounded picture, its credit as a caption under it, and the stepper as a text row there. |
| 9 | The calendar was mostly "No data", with a six-swatch key and a three-line note. | The year stays (the owner's, see below). The key, the sentence and the note became one line: "Since 29 Oct · Fewer ▢▢▢▢ More". |
| 10 | Twelve type sizes. | The page's steps are now 38 (title), 22 (headline, the feed's heading), 15/16 (body, block titles), 13/14 (meta, evidence) and 12 mono (times, counts). The 17, 18 and 24px one-offs are gone from the first page. |
| 11 | The statement counted 8 incidents over a feed of 19 posts that included patches. | The Incidents view lists only incidents in which an organisation was itself hit (the API's `organization_hit`), so the count and the feed agree. Patches and flaws are the Vulnerabilities view. |
| 12 | Every instrument both explained how to read itself and told the reader what to do. | One fact each: the globe says where most were and how many are not placed; the chart says what it counts and on what date basis. |

## Mobbin references

- **Linear** (sidebar with views and filters). Quiet text rows, with state shown in ink and weight, not in a box. Followed by the sidebar and its one control style.
- **Higgsfield** (community feed) and **Contra** (feed with a right rail). The feed dominates; the rail is light and secondary. Followed by the overview.
- **Bluesky / Buffer** (feeds). A post's text comes first and its media after it. Followed by the post's reading order, with the picture after the evidence.
- **incident.io status page** (system status). One line per component, its state in words. Followed by the sources: "14 sources checked: 1 failing, …", the failing ones first, three shown, the rest on request.
- **Braintrust** (logs and issues). A summary line before the detail.

## Bencho

The sources' expand control is a plain button with `aria-expanded`. The nearest Bencho blocks (Expand card, Day agenda) are built to perform, and this only needs to open, so the hand-made button is the better fit.

The race bars (Bencho Pro) and the corner actions (Action node, MIT) stay, because they were the owner's own asks.

## The review's asks and the owner's, where they met

| Point | Choice | Why |
|---|---|---|
| Card headline | **Review.** The event's title, not "organisation + category". | The owner asked for posts that say what happened. `headline` from #22 replaces the title once it is sent (`headlineOf` in source-card.tsx). |
| Reading order | **Review**, in full: headline; meta; one sentence; evidence; action; Watch/Share/Details. | |
| Number of sources in the meta line | **Changed.** The count sits in the evidence ("Reported by 3 news outlets."), not in the meta line. | Said once. |
| Score | **Review, second option.** The number left the post. On the incident's page it is labelled "Evidence confidence", with How we score a click away. | Evidence before the number. |
| Pictures | **Owner.** Every incident with a picture still has a large one (3:2). | The owner wanted picture cards. The review is satisfied by order: the picture follows the words, so it never pushes the headline or the evidence down. |
| Photo vs logo | **Both.** A photo is 3:2; a mark is a short light band (4:1). | They no longer read as the same thing. |
| Compact rows | **Review.** Attacker claims and vendors' releases are text posts with no picture. | |
| Stepping through reports | **Owner, reduced.** The picture still steps through the reports' own pictures (pointer, arrows, swipe), as a text row under it. | The report headlines are no longer written on it; the evidence links reach each report. |
| Corner actions on hover | **Owner, kept.** Show only and Copy link fold out of the corner on a desktop pointer. | Watch, Share and Details are words at the post's foot for everyone, and "More" holds the corner's two on touch, so nothing depends on hover. |
| Calendar | **Owner.** The whole year, like GitHub. The standing view was removed rather than shrinking the period. | The critique suggested tracked weeks only; the owner asked for the year and rejected the shortened period. |
| Companies hit most | **Owner's race bars, kept, moved to the overview.** | They count only incidents in which the organisation was itself hit (#21). The review's "only once their metric is right": #22's victims-only list will tighten it. |
| Recently exploited | **Removed.** | The Vulnerabilities view, "Known to be exploited", holds the same flaws with their evidence. |
| Phone order | **Review.** The overview follows the whole feed. | |

## The filters, now

- **View:** Incidents · Vulnerabilities · Research.
- **Watching:** the reader's own view, below a hairline.
- **Type:**
  - Incidents: Any type · Breaches · Ransomware.
  - Vulnerabilities: Any vulnerability · Known to be exploited.
- **Date:** Any time · Past 7 days · Past 30 days.
- **Organisation:** any organisation the view names.
- **Sort:** Latest · Trending (the API's ranking: independent sources in the last 72 hours).

Everything is kept in the address: `?view=`, `?type=`, `?exploited=1`, `?days=`, `?company=`, `?sort=trending` and `?watching=1`. Old `?tab=` addresses land on their view.

On phones, the views and Watching are one row, and the rest sit behind "Filters".
