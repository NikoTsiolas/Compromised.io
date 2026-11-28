# Synthetic test data

Hand-written inputs for tests that need content no real capture contains (for example markup in a
headline). These are **not real captures and not real incidents**; every item says so in its
headline, and links point at `example.com`. Test data only: never loaded into production.

| File | Purpose |
|---|---|
| `text-not-markup.xml` | Browser seam: a headline with `<`, `&` and an escaped `<script>` must reach the page as text. It names a breach so that it lands in the All tab. |
| `vulnerability-gate.xml` | Pipeline, API and browser seams: flaws in products on the "people use" list (Windows, Chrome) that are exploited, critical, or neither. No real capture had one. |
| `ransomware-live-hostile.xml` | Pipeline seam: items shaped like Ransomware.live whose link or guid is an `.onion` address or an off-site "leak" page, and whose descriptions carry contact details. No leak-site or `.onion` link may be stored. |
| `msrc-sug-exploited.json` | Pipeline seam: an MSRC SUG answer (trimmed to the fields used) marking two listed-product CVEs from the real MSRC sample as exploited. No real answer had an exploited flaw in a listed product. Their release dates are the real ones (#17): WebClient was released on 8 Sep, so it stays out of a 30-day window. |
| `msrc-sug-rerevised.json` | Pipeline seam (#17): the real WebClient row (released 8 Sep, revised 23 Nov) with its rating raised to Critical and exploited, so that only its age keeps it out. |
| `msrc-revisions.xml` | Pipeline seam: a feed shaped like the MSRC Update Guide with two Windows CVEs, each with two revisions. |
| `msrc-sug-revisions.json` | Pipeline seam: ratings for the two CVEs in `msrc-revisions.xml`, both exploited, released 13 Oct and 10 Nov. |
| (built in `tests/msrc_sug_model.py`) | Pipeline seam (#17): the SUG API's 400 for a filter of too many terms. The message, "Failed validating query options", is the real one; the JSON around it is synthetic (the real body was not captured). |
| `cve-outside-window.xml` | Pipeline seam: an item naming CVE-2023-25914, dated 3 December 2026, more than 7 days after the real CISA and Security Affairs records that name it. No real capture had a shared CVE outside the window. |
| `same-canonical-url.xml` | Pipeline seam: a second source whose item links the real BleepingComputer 1Password article (with tracking parameters and a fragment) under an unrelated headline. No two real captures shared a URL. |
| `adversarial-headlines.xml` | Pipeline seam: headlines and excerpts that try to instruct the LLM enricher (set a status or score, break out of the untrusted-data wrapper, plant an action line or a link). |
| `enrichment-replies.json` | Browser seam: stand-in model replies for two synthetic items (`compromised.seed --sample-enrichment`), so the page shows an AI summary and a stated action line without calling the model. |
| `press-on-a-ransomware-claim.xml` | Pipeline seam (#4 with #5 and #8): a press item naming the victim of a real Ransomware.live claim, as a feed tag, so that it joins the claim's event. No real capture covered a claimed victim. |
| (built in `tests/pipeline/test_trust.py`) | Pipeline seam (#7): `later_press_item` writes one hand-written press item, headline prefixed `[Synthetic test item]`, naming the victim of a real Ransomware.live claim, to test which wording marks an event "Disputed". No real capture contained a denial or retraction. |
| `publisher-images.xml` | Browser seam: two breaches whose feed items carry an image URL on `images.example.com`. The browser suite answers one with a picture and the other with an error, to check the image, its credit and the fallback tile. |
| `kev-history.json` | Pipeline and API seams (#15): a catalog shaped like CISA KEV with 13 entries spread over November 2024 and January to June 2026 (none in May), so the per-month history, the spike rule and its notable entries can be checked across several months. The real sample is trimmed to 3 entries, all added on one day. CVE numbers use the impossible year 0000 and every description starts with `[Synthetic test entry]`; names follow CISA's "vendor product weakness" pattern so the shortened notable titles can be checked. |
| `most-reported.xml` | Pipeline and API seams (#15): three separate data-breach events naming the fictional Contoso Pharmacy, two inside the 30-day window and one in early October outside it. No real capture names one organisation in two separate events. |
| `incident-log.xml` | API and browser seams (#18): press items about organisations the catalog places (1Password and Shopify in Canada, Adobe in the United States, Revolut in the United Kingdom, the last on 19 October as the earliest report), one named organisation outside the catalog with no country anywhere (Fabrikam Freight, fictional) and one commentary piece, on chosen days, so the globe's places, the unplaced count and the calendar's per-day counts and first tracked day can be worked out by hand. |
