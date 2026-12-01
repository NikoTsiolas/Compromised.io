# Product

<!-- impeccable:product-schema 1 -->

Written on 2026-11-28 for issue #18 from the project wiki (`docs/wiki/`), not from an interview:
the owner was away and the session that wrote it could not ask him. Every line below restates a
decision recorded in the wiki with its date; nothing here is new product truth.

## Platform

web

## Users

Ordinary, non-technical people who want to know whether a company or product they use has been
hit by a security incident (owner's decision, 2026-11-26, superseding the brief's "technically
sophisticated users"). Technical readers are served second, behind "Technical details" expands
and on event pages. They should feel capable, not lectured (2026-11-28).

## Product Purpose

Compromised is a plain-language log of publicly reported security incidents. It indexes and
links to original reporting and writes no articles of its own. One incident is one persistent
record that several reports feed, with a status, how it happened when known, a timeline of its
sources and a trust label with a published score. Success: a visitor understands what happened,
to whom, and how sure anyone is, in seconds.

## Positioning

An incident index, not a publication (2026-11-28): the unit is the incident, not the article.
Five articles about one breach are one entry here, named for the incident ("1Password data
breach"), with every publisher's headline in its timeline linking out.

## Operating Context

- Fourteen sources (press RSS, vendor research, CISA KEV, MSRC, Ransomware.live) polled by a
  worker; reports grouped into incidents; classified by rules, summarised by a model labelled
  "AI summary" where used.
- The database holds roughly the last 30 days; older history does not exist and must not be
  implied.
- One first page, the incident log at `/`, which is also the feed (its sidebar sifts by kind,
  Watching or company; `/feed` redirects there with its query since #19); event pages at
  `/events/<id>`; search at `/search`; lookup at `/lookup`; a `/preview` route shows invented
  sample data under a "Sample data" banner and never ships in production.

## Capabilities and Constraints

- Trust: verification status comes from source tier, never from content or the model. Labels:
  "Confirmed by …", "Reported by N news outlets", "Claimed by attackers, not confirmed",
  "Disputed". A 0-100 score from a fixed formula is always shown beside its label and source
  names, never alone.
- Attacker claims (Ransomware.live) are never presented as fact and never get a publisher photo.
- Location: only structured data (a country per catalog organisation, or a source's own country
  field). Never inferred from headline text. Unknown locations are counted as unplaced. Attack
  origin is never plotted.
- No fabricated incidents or engagement; any fixture is labelled sample data.
- Out of scope: accounts, payments, comments, AI-written articles, marketing pages.

## Brand Commitments

- Name "Compromised", wordmark in title case, tagline "The internet's incident log" (approved by
  the owner on 2026-11-28, replacing "Know what's been compromised").
- Helvetica Neue through the system stack, no shipped font files; monospace for times and
  identifiers.
- White ground, light by default for everyone, dark behind a toggle; one muted red accent kept
  for attacker claims and live state.
- Owner's bans: no neon, Matrix imagery, hooded figures, shields, threat maps, heavy gradients;
  "no vibecoded signs and such please. no glowing dots."
- Components and references come from shadcn, the Mobbin MCP and the Bencho MCP (Bencho Pro
  held; Pro-derived code lives in `web/components/bencho-pro/`).

## Evidence on Hand

Real ingested incidents in the local database; the CISA KEV catalog (1,805 entries); publisher
feed images and article preview images, loaded by the reader's browser from the publisher with
credit. No testimonials, user counts or press exist and none may be invented.

## Product Principles

1. Incidents, not articles: name and group by what happened, link out to who reported it.
2. Say how sure we are, every time, in words first.
3. Show only what the data supports; say plainly what is unknown or not yet tracked.
4. Plain language first, technical detail one step away.
5. Calm by default: nothing flashes, glows or pulses for attention.

## Accessibility & Inclusion

WCAG AA contrast in both themes (measured by `web/scripts/contrast.mjs`); keyboard access to
every control; a non-visual equivalent for every chart or map; reduced motion honoured.
