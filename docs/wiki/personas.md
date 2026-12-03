# Reader personas and how to audit with them

2026-12-02: Drafted by an agent (Opus) from this wiki, not from user research. No real reader was interviewed. Niko has not reviewed these on this date. Written after he asked to "create personalities of who will be using and audit when done implementing" and to "audit for vibecoded looks, improvements, visual and UX user experience". Every persona traces to a decision cited below; where the wiki says nothing, the persona says less.

Pages named here are those on `mvp` at `NikoTsiolas/Compromised.io@79ba6b2` plus `claude/v1-layouts@2622735` (not merged on this date): Home `/`, the service picker `/services`, an incident `/events/<id>`, a shared link `/s/<code>`, My services `/my-services`, Everything `/everything`, Lookup `/lookup`, Search `/search`, How we score `/how-we-score`, Terminology `/terminology`, Sign in `/sign-in`. Team and email-preference screens were not built on this date.

Rules every persona tests, from `CLAUDE.md` and [Product and audience](product-and-audience.md): the site never tells a reader they are compromised, exposed or safe; verdicts are about a company's customers in general; anything AI-written says so; no invented numbers.

## The personas

### 1. Dana, arrives from a shared link on her phone
Dana is 46, runs a dental practice's front desk, and does not follow security news at all. Her sister sent her a Compromised link in WhatsApp saying "you use this, right?".
- **Came to:** find out whether she has to do anything, then get back to work.
- **Already knows:** what a password is. Not "breach", "CVE", "ransomware" or "credential stuffing".
- **Device and context:** a mid-range phone, one hand, at work between patients, maybe on mobile data. Opens `/s/<code>` straight from the chat; has never seen the site.
- **Trusts it when:** the first screen says in plain words what happened and what to do, and shows who shared it (the 2026-12-02 shared-link decision: summary, to-do, the way to the article, the sharer's name). **Leaves when:** she meets jargon before the answer, a sign-in wall, or a page that looks like a news site or an ad.
- **Tasks:**
  1. Open the shared link and, within 10 seconds, say whether she needs to do anything and what.
  2. Do the first step without leaving the page more than once.
  3. Find out who sent this to her and that it is not a scam page.
  4. Find what "Worth checking" (or whatever verdict shows) means without searching elsewhere.
  5. Get to the original news article and back.

### 2. Marco, returning reader with nine services, checks in weekly
Marco is 34, a project manager at a software company who is not technical about security. He picked nine services last month (Google, Apple, Microsoft 365, Slack, Dropbox, his bank, PayPal, Netflix, LastPass) and gets the weekly digest.
- **Came to:** see in one glance whether anything he uses changed this week, and finish steps he started.
- **Already knows:** the site, its verdict words, that steps can be ticked. Signed in by emailed link (no password, per [Accounts and privacy](accounts-and-privacy.md)).
- **Device and context:** laptop at 1440 on Monday morning, sometimes the phone in the evening from the digest email.
- **Trusts it when:** Home leads with his services and their state (2026-12-02: "the security of your ecosystem" at a glance, no points or progress rings), and ticked steps are remembered. **Leaves when:** Home makes him scroll past general news to find his own services, or the same incident looks new every week.
- **Tasks:**
  1. On Home, say within 10 seconds which of his services had something new since last week, if any.
  2. Open the one with the highest verdict and tick the step he has done.
  3. Add a tenth service and remove one, then return to Home.
  4. Find where he left a started incident ("3 of 5 done") on My services.
  5. From a digest email link, land on the right incident on the phone.

### 3. Priya, worried after hearing a company she uses was "hacked"
Priya is 29, a nurse who heard on the radio that a retailer she shops at was hacked. She types the company name into Google, or straight into the site if someone named it.
- **Came to:** learn if it is real, whether her card or password could be involved, and what to do tonight.
- **Already knows:** that "hacked" is bad. Nothing about how sure a report is, or the difference between an attacker's claim and a company confirming.
- **Device and context:** phone on the sofa, anxious, reads more than Dana but wants reassurance that is honest.
- **Trusts it when:** the page shows how sure it is in words ("Claimed by attackers, not confirmed", "Confirmed by the company", per [Trust labels and score](trust-labels-and-score.md)) and what was involved; a company with nothing found says "no public reports" without calling her safe (the Lookup rule of 2026-11-28). **Leaves when:** the page shouts, frightens without steps, or says "you are affected" or "you are safe".
- **Tasks:**
  1. Find the incident for a named company via Search or Lookup in under 30 seconds.
  2. Say how sure the site is that it happened, and why, in her own words.
  3. Say whether card details or passwords were involved, or that it is not known yet.
  4. Find what to do tonight, and tell whether that advice came from a source or from AI.
  5. Look up a company with no reports and say what the page claims and does not claim.

### 4. Tom, looks after IT at a 25-person firm
Tom is 41, office manager at an architecture practice, and also the person who resets passwords and pays for the software. He is not a security specialist and has no security team.
- **Came to:** get alerts for the firm's tools into the team's Slack channel and a weekly email for colleagues, without becoming a security analyst (the team decisions of 2026-12-02).
- **Already knows:** the firm's tools and admin consoles, Slack webhooks only vaguely. Some jargon ("2FA", "phishing"); not CVE numbers.
- **Device and context:** desktop at 1440 during work hours, may forward a page to the partners.
- **Trusts it when:** setup is short, it says what will be posted and how often (only Act now or Worth checking at once, the rest weekly), and that it tracks no one (no record of which member did what). **Leaves when:** setup asks for things he cannot find, pricing or plans appear (everything is free at launch), or posts would flood the channel.
- **Tasks:**
  1. Create a team with ten tools and say how many alerts a week to expect.
  2. Connect a Slack channel and find what a post will look like before it goes out.
  3. Invite two colleagues to the weekly email and say what they will receive first.
  4. Open the admin summary and decide which incident to raise with the partners.
  5. Copy a plain summary of one incident into an email to the partners.
  (Team screens were not built on 2026-12-02; until they are, run tasks 4 and 5 only and note the rest as not testable.)

### 5. Lena, sceptical technical reader
Lena is 38, a backend engineer who reads Hacker News and the vendors' own advisories. A colleague posted a Compromised link; she will check it against the primary source.
- **Came to:** see whether the site adds anything and whether it gets facts right.
- **Already knows:** CVEs, exploited-flaw lists, the difference between a vendor advisory and a press write-up, how ransomware leak sites work.
- **Device and context:** laptop at 1440, several tabs open, the original advisory in one of them.
- **Trusts it when:** every claim links to its source, the score sits next to its label and sources and "How we score" explains it (2026-11-26), the headline is the publisher's own, AI text is labelled AI, and technical details (CVE numbers) are one click away. **Leaves at the first:** overclaim (a verdict stronger than the sources), a wrong company or product (the WhatsApp flaw that produced "Update Android", 2026-12-02), an invented-looking number, or a summary cut mid-sentence.
- **Tasks:**
  1. Open an incident and trace each fact on the first screen to a named source in two clicks or fewer.
  2. Find the CVE number and the vendor advisory link.
  3. Say why the incident has its score, using `/how-we-score`.
  4. Find one place where the site's wording is stronger than its sources, or confirm there is none.
  5. Check that view and reaction counts look real (no round or inflated numbers on a new incident).

### 6. Ruth, low vision, uses large text and reduced motion
Ruth is 63, a retired teacher with macular degeneration. She sets her phone's text size to the largest, turns on reduce motion, and uses VoiceOver for anything long.
- **Came to:** the same as Priya: check a company she heard about, and later manage her few services.
- **Already knows:** her phone's accessibility settings well; little about security.
- **Device and context:** iPhone at 390 wide with text zoomed to 200%, reduce motion on, sometimes VoiceOver. On a laptop, browser zoom at 200%.
- **Trusts it when:** text reflows without sideways scrolling, every control says what it does out loud, the verdict is in words and not colour alone, nothing moves under reduced motion (2026-12-02: "motion only where something happens, off under reduced motion"). **Leaves when:** text is cut off, buttons are icons with no name, or something keeps moving.
- **Tasks:**
  1. With text at 200%, open an incident and read the verdict and first step without sideways scrolling.
  2. With VoiceOver, move by headings from the top of an incident to "What to do" and tick a step; hear that it was ticked.
  3. With reduce motion on, load Home and Everything: nothing slides, fades in word by word, or loops.
  4. Use the back control at the top left to return from an incident with the keyboard alone (laptop).
  5. Tell verdicts apart in greyscale (screenshot with colour removed).

## How to audit as a persona

For an agent walking the built site after a page is implemented. One persona per pass; do not blend them.

**Before you start**
1. Start the site locally (the `run` skill, or `preview_start` from `.claude/launch.json`) and note the commit you are auditing.
2. Open it in a browser at **390x844** (phone) and at **1440x900** (laptop). Personas 1, 3 and 6 start on the phone; 2, 4 and 5 start on the laptop; then repeat each task once at the other size.
3. Read the persona aloud to yourself. You know only what they know. If a word would stop them, it stops you.
4. Note whether the data is real or labelled sample data. Never invent content to make a task possible.

**For each task**
1. Start from where the persona starts (a shared link, Home, a search engine landing on an incident). Take a screenshot before touching anything.
2. Record where the eye lands first, honestly: the largest, darkest or most coloured thing, not what was meant to be first.
3. Attempt the task. Time the tasks that carry a time limit.
4. Record, as they happen:
   - the **first point of confusion** (where you hesitated or guessed);
   - **words the persona would not understand**, quoted exactly;
   - **dead ends** (no way forward, no way back, a link that goes nowhere or off-site unexpectedly);
   - anything that feels **untrue or overclaimed**, including any wording that tells the reader they personally are affected, exposed or safe, AI text not labelled AI, or a number that looks made up;
   - what the persona **missed entirely** (something on the page that would have helped but they never saw).
5. Mark the task: done, done slowly, or not done.
6. Save screenshots to `.scratch/audit/<YYYY-MM-DD>/<persona>-<page>-<width>-<n>.png` (the `.scratch/` folder is not committed).

**Then** run the vibe-coded checklist below on one screenshot per page per width.

**Report format** (paste into the report back to the lead; do not commit it):

```
Audit: <persona name>, commit <sha>, <date>, data: real | sample
Tasks: 1 done / 2 done slowly / 3 not done ...
Eye lands first: <page>: <what>, ...

| Page | Persona | Severity | What happened | Suggested fix | Screenshot |
|------|---------|----------|---------------|---------------|------------|
| /events/123 | Dana | Blocks the task | Verdict below the fold at 390; she scrolled past it into "Technical" | Move verdict and first step above the picture on phones | .scratch/audit/2026-12-02/dana-events-390-1.png |

Checklist failures: <item numbers, page, width>
Not checked: <what you could not test and why>
```

Severity has three values only: **Blocks the task** (the persona could not finish or would leave), **Slows it** (finished, but hesitated, guessed or backtracked), **Cosmetic** (looks wrong, did not change the outcome). Sort the table by severity. A finding with no screenshot is not a finding.

## Vibe-coded tells checklist

Answer each yes or no from a screenshot (a few need the page open). Any "yes" is a finding. Sources: Niko's words recorded in [Design direction](design-direction.md) and [Product and audience](product-and-audience.md) (dates given), `CLAUDE.md`, and the Impeccable skill's `reference/craft-floor.md` ("Refuse" and "Verify") and `reference/critique-rubric.md` (cognitive load and the persona checks).

**Surfaces and colour (Niko)**
1. Is any panel, band or card filled with a pale tint of a status colour (amber, red, green, blue wash behind text)? (2026-12-02, "background hue colours"; status colour belongs only in small solid marks, a thin rule or the verdict word.)
2. Is there a gradient anywhere: background, button, text or image overlay? (2026-11-26 brief; 2026-12-01.)
3. Does anything glow: a coloured halo, blur haze, or a shadow with no offset? (Craft floor, "Depth".)
4. Is there a glowing, pulsing or blinking dot, or a "live" light? (2026-11-28, "No glowing dots".)
5. Does a card or box have a coloured bar down one side? (2026-12-02 brief; craft floor bans it in any colour.)
6. Is the default theme dark? (Ruled out in `CLAUDE.md`.)
7. Does colour appear that carries no meaning (decorative accent, rainbow of tag colours)? (`CLAUDE.md`: colour carries meaning.)
8. Is the page mostly black text on white with nowhere for the eye to land? (2026-12-02, "too white"; `CLAUDE.md`.)

**Layout (Niko)**
9. Does it look like a news site or an article list (column of headlines and bylines, Security Affairs-like)? (2026-11-26 "too news esque"; 2026-11-28; 2026-12-02.)
10. Is more than about a third of the screen empty at 1440, or is content held in a narrow column with bare margins? (2026-12-01 "about 75% of the screen"; 2026-12-02 "80% of the page is empty".)
11. Is the page structure a grid of same-size cards, each an icon, a heading and a line of text? (Craft floor, "Page scaffolds".)
12. Is a card nested inside another card? (Craft floor.)
13. Is there a post or incident with no picture, logo or designed tile? (`CLAUDE.md`: pictures on every post.)
14. Is the incident page a stack of boxed "At a glance" tiles or labelled sections instead of tabs or a clear lead? (Rejected 2026-12-02: "hate this ... be more professional".)
15. Is there an inner page with no back control at the top left? (2026-12-02.)
16. Are there points, levels, streaks, progress rings, badges or leaderboards? (2026-12-02.)
17. Is there a comment box? (Ruled out 2026-11-26 and 2026-12-02.)

**Type, icons and labels (craft floor and earlier rulings)**
18. Is there a small label or eyebrow above a heading (e.g. "AT A GLANCE" over the title)? (Craft floor ban; removed 2026-11-28.)
19. Is any label in monospace capitals, or monospace used to look "technical" rather than for a code or number? (Craft floor; removed 2026-11-28.)
20. Is there an emoji or Unicode symbol used as an icon (✓ ⚠ 🔒 ▢)? Reaction emoji chosen as reactions are the exception. (Craft floor; 2026-12-01.)
21. Do icons mix styles (different stroke weights, filled and outlined together)? (Craft floor.)
22. Is there an icon-only button with no visible word? (Critique rubric, "Jordan" and "Sam".)
23. Are there section numbers (01, 02, 03) that carry no meaning? (Craft floor.)
24. Is there gradient or outlined display text, or a heading over 6rem? (Craft floor.)
25. Is there a shield, padlock, hooded figure, Matrix code, neon green or a threat map? (2026-11-26 brief; hooded-figure photo flagged 2026-12-01.)
26. Is there a big-number "hero metric" block (huge number, tiny label, accent)? (Craft floor.)

**States, motion and finish**
27. Does anything loop: skeleton shimmer, spinner left running, pulsing badge? (2026-11-28; `CLAUDE.md`.)
28. With reduced motion on, does anything still move? (2026-12-02.)
29. Do several sections fade or slide in the same way on load? (Craft floor, "Motion".)
30. Are focus rings, text selection or scrollbars the browser's default blue/grey? (Craft floor, "Browser surfaces".)
31. Is any body text below 4.5:1 contrast, or grey text sitting on a coloured surface? (Craft floor, "Contrast".)
32. Is an empty, loading or error state blank, or "No results" with no next step? (Critique rubric, "Riley".)
33. Does a summary end mid-sentence or carry a publisher's byline? (2026-12-01, 2026-12-02.)
34. At 390, does anything scroll sideways, overflow, or sit under a tap target smaller than 44px? (Craft floor, "Type"; critique rubric, "Casey".)

**Words**
35. Is there a technical word (CVE, exploit, IOC, TTP, credential stuffing) with no plain explanation beside it or a link to Terminology? (2026-12-01: jargon stays, each with an explanation.)
36. Are there more than four choices or actions competing at one decision point? (Critique rubric, "Working memory rule".)
37. Does any line tell the reader they personally are compromised, exposed or safe? (`CLAUDE.md`, never bends.)
38. Is any AI-written text (verdict sentence, general guidance) shown without an AI label? (`CLAUDE.md`; 2026-12-01.)
39. Does a control's label fail to say what it does ("Submit", "Click here", "Learn more")? (Craft floor, "Copy".)
