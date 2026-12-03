"""Feed scope: which tabs an event appears in.

Rules (docs/wiki/feed-scope-and-sources.md):
- Commentary, product announcements and promotional posts appear in no tab; nor do
  announcements and legal or policy news (#22: not incidents, pipeline.roles.NOT_INCIDENTS).
- Threat research, malware analysis and espionage reports appear only under Research, as does
  every event whose type is research (#22).
- Every other tab needs a named affected organization or product.
- A vulnerability appears only when its product is on the "people use" list and it is critical
  or exploited; it then shows in All and Update now, and in Under attack when exploited.
- An attacker claim with no other coverage appears only under Ransomware.

``refresh_event`` derives an event's facts from all of its source records, lays the enricher's
stored output over them (#8: category and commentary flag; the organization only when the rules
found none) and stores them with its tabs and action line. Call it whenever an event gains or
loses a record (#5) or a record's metadata is revised; it also re-assesses the event's
verification status and score (#7, pipeline.verifier).
Trending is ranked by a query (#10), so it is never stored as a tab.
"""

import re
from dataclasses import dataclass, replace

import psycopg

from compromised import catalog, storage
from compromised.pipeline import (
    batches,
    claims,
    classifier,
    guidance,
    plain_words,
    search_terms,
    shared_terms,
    verifier,
)
from compromised.pipeline import impact as impact_rules
from compromised.pipeline import roles as role_rules
from compromised.pipeline import verdict as verdict_rules
from compromised.pipeline.actions import required_action_line
from compromised.pipeline.classifier import VULNERABILITY_CATEGORIES, classify
from compromised.pipeline.extractor import Affected, extract
from compromised.pipeline.extractor import judged as extract_judged
from compromised.sources import Tier

# Tab ids double as URL slugs. Labels are the reader-facing names.
TABS: dict[str, str] = {
    "all": "All",
    "breaches": "Breaches",
    "ransomware": "Ransomware",
    "under-attack": "Under attack",
    "update-now": "Update now",
    "research": "Research",
    "trending": "Trending",
}
RESEARCH_CATEGORIES = frozenset({"research", "malware", "espionage"})
BREACH_CATEGORIES = frozenset({"data_breach", "credential_leak"})

# What "an organisation was actually hit" means (#21), the one rule behind the globe's places,
# "Companies hit most" and the per-day calendar. See ``organisation_hit``.
# Categories that are in themselves something done to the organisation named.
HIT_CATEGORIES = frozenset({"data_breach", "credential_leak", "ransomware"})
# Categories that count only when a headline says the organisation was attacked
# (``ATTACK_WORDING``): a supply-chain story may be about poisoned packages in a registry that
# was not itself hit, and "other" also holds announcements and policy news.
HIT_IF_ATTACKED = frozenset({"supply_chain", "cloud_security", "ai_security", "other"})
ATTACK_WORDING = re.compile(
    r"\b(?:hack(?:ed|s)?|breach(?:ed|es)?|compromis(?:e|ed|es)|attack(?:ed|s)?|cyberattacks?"
    r"|cyber-attacks?|stole|stolen|steal(?:s|ing)?|leak(?:ed|s)?|ransomware|hijack(?:ed|s)?"
    r"|intrusions?|victim|extort(?:ed|ion))\b",
    re.IGNORECASE,
)
HIT_RULE = (
    "Counts incidents in which a source's own words say a named organisation was itself"
    " breached, attacked, hacked or hit, reported by a news outlet or an official source."
    " Organisations that only made the product involved, reported or researched the incident,"
    " or were merely mentioned are not counted; nor are research, announcements, legal news and"
    " attacker claims nobody else reported."
)


@dataclass(frozen=True)
class EventFacts:
    category: str
    commentary: bool
    organization: str | None  # None means unknown
    organization_key: str | None
    logo: str | None
    # How surely the organisation is the one hit (extractor.Affected.confidence); None if unknown.
    organization_confidence: str | None
    # A source's headline says something was attacked (``ATTACK_WORDING``, #21).
    attack_named: bool
    people_use: bool
    exploited: bool
    critical: bool
    claim_only: bool  # every source is an attacker-claim aggregator
    # Incident truth (#22): the event's type, whether it is an incident, and its roles.
    event_type: str = "other"
    is_incident: bool = True
    roles: role_rules.Found | None = None
    # Every source is an attacker's claim naming a placeholder ("Company #286"): not an incident,
    # shown nowhere (pipeline.claims).
    placeholder: bool = False

    @property
    def victims(self):
        return self.roles.victims if self.roles else ()


def tabs_for(facts: EventFacts) -> frozenset[str]:
    if facts.placeholder:
        return frozenset()
    if facts.commentary or facts.event_type in role_rules.NOT_INCIDENTS - {"research"}:
        return frozenset()
    if facts.event_type == "research":
        return frozenset({"research"})
    if facts.category in RESEARCH_CATEGORIES and facts.event_type == "other":
        return frozenset({"research"})
    if facts.organization is None:
        return frozenset()
    if facts.category in VULNERABILITY_CATEGORIES:
        if not (facts.people_use and (facts.critical or facts.exploited)):
            return frozenset()
        return frozenset({"all", "update-now"} | ({"under-attack"} if facts.exploited else set()))
    if facts.claim_only:
        return frozenset({"ransomware"}) if facts.category == "ransomware" else frozenset()
    tabs = {"all"}
    if facts.category in BREACH_CATEGORIES:
        tabs.add("breaches")
    if facts.category == "ransomware":
        tabs.add("ransomware")
    return frozenset(tabs)


def organisation_hit(facts: EventFacts, tabs: frozenset[str] | None = None) -> bool:
    """Whether an event has an evidenced victim (``HIT_RULE``, #22), the only events the globe,
    "Companies hit most" and the per-day calendar count:
    - it is an incident (pipeline.roles.NOT_INCIDENTS: not research, an announcement, legal or
      policy news or commentary) on the main feed (the All tab), not an attacker's claim that
      nobody else reported;
    - at least one source's own words or structured fields say a named organisation was
      breached, attacked, hit or the like (a victim role with its evidence, pipeline.roles).
      A product, its vendor and whoever reported it are other roles and never count.
    Since #22 this replaces #21's category and attack-wording conditions: the victim's evidence
    is the attack wording, bound to the organisation."""
    tabs = tabs_for(facts) if tabs is None else tabs
    return facts.is_incident and "all" in tabs and not facts.claim_only and bool(facts.victims)


def facts_for(records, *, release_kind: str | None = None) -> EventFacts:
    """Facts for an event from its source records, earliest first.

    The earliest record sets the category and commentary flag (it also gives the event its
    headline); the organization is the first one any record names; the vulnerability signals
    hold if any record carries them.
    """
    classified = [classify(r) for r in records]
    lead = classified[0]
    found = [a for a in map(extract, records) if a is not None]
    # A sure match in any record beats a weak one in an earlier record.
    affected = next((a for a in found if a.confidence == "strong"), found[0] if found else None)
    truth = role_rules.for_event(records, release_kind=release_kind)
    placeholder = bool(records) and all(
        classifier.source_prior(r.source_id) == "claim"
        and claims.is_placeholder(str((r.metadata or {}).get("victim") or ""))
        for r in records
    )
    if placeholder:
        truth, affected = replace(truth, victims=()), None
    affected = _affected(affected, truth)
    if (
        affected is not None
        and affected.confidence == "weak"
        and (affected.key or "") in role_rules.PLATFORMS
    ):
        # "Q-Dir and DesktopOK Windows utilities": where the software runs is not who or what
        # the incident is about (#32); it is filed under the product its sources name, if any.
        affected = None
    named = {r.name.casefold() for r in truth.products + truth.vendors}
    if (
        affected is not None
        and truth.event_type in FLAW_TYPES | {"supply_chain"}
        and truth.products
        and not truth.victims
        and affected.name.casefold() not in named
        and not any(affected.name.casefold() in n for n in named)
        and not any(
            affected.name.casefold() in r.headline.casefold()
            for r in records
            if not shared_terms.names_several_products(r)
        )
        and not (
            affected.key
            and any(
                (entry := catalog.load().first_in(p.name)) and entry.key == affected.key
                for p in truth.products
            )
        )
    ):
        # "Hackers Exploit Two GeoServer Flaws ..." mentioning Drupal in its excerpt: a flaw is
        # filed under the product its sources name, not a name no headline gives (#40).
        affected = None
    if affected is None and truth.event_type in FLAW_TYPES | {"supply_chain"} and truth.products:
        first = truth.products[0]
        entry = catalog.load().by_key(first.key) if first.key else None
        affected = Affected(
            name=first.name,
            key=first.key,
            logo=entry.logo if entry else None,
            people_use=entry.people_use if entry else False,
            confidence="weak",
        )
    return EventFacts(
        category=lead.category,
        # The classifier's flag (no incident words in a press headline) gives way to a type the
        # roles found: research about a threat actor is research, not commentary (#22).
        commentary=truth.event_type == "commentary"
        or (lead.commentary and truth.event_type not in {"research"} | role_rules.INCIDENT_TYPES),
        organization=affected.name if affected else None,
        organization_key=affected.key if affected else None,
        logo=affected.logo if affected else None,
        organization_confidence=affected.confidence if affected else None,
        attack_named=any(ATTACK_WORDING.search(r.headline) for r in records),
        people_use=affected.people_use if affected else False,
        # Confirmed by a source, as the verdict reads it (pipeline.verdict): "After Zero-Day
        # Exploitation" of another flaw, a suspicion or "zero-day" alone is not (2026-12-03, #49).
        exploited=verdict_rules.confirmed_exploitation(records),
        critical=any(c.critical for c in classified),
        claim_only=all(c.claim for c in classified),
        event_type=truth.event_type,
        is_incident=truth.is_incident and not placeholder,
        roles=truth,
        placeholder=placeholder,
    )


def _affected(affected, truth: role_rules.Found):
    """The organisation an event is filed under (#22): its first evidenced victim, named
    strongly; else the rules' match (#21), unless that name is only the event's reporter, or
    the event is not an incident and the name is only its vendor: then none."""
    if truth.victims:
        victim = truth.victims[0]
        entry = catalog.load().by_key(victim.key) if victim.key else None
        return Affected(
            name=victim.name,
            key=victim.key,
            logo=entry.logo if entry else None,
            people_use=entry.people_use if entry else False,
            confidence="strong",
        )
    if affected is None:
        return None
    names = {affected.name.casefold(), (affected.key or "").casefold()}
    reporters = {r.name.casefold() for r in truth.reporters} | {
        (r.key or "").casefold() for r in truth.reporters if r.key
    }
    vendors = {r.name.casefold() for r in truth.vendors}
    if names & reporters - {""} and truth.event_type not in FLAW_TYPES:
        # "Okta Links ... Data Leak Site": the one who reported it. A vendor warning of its own
        # flaw stays: a flaw is filed under its product or vendor.
        return None
    if not truth.is_incident and affected.name.casefold() in vendors:
        return None
    if affected.confidence == "strong" and _claims_more(affected, truth):
        return replace(affected, confidence="weak")
    return affected


FLAW_TYPES = frozenset({"vulnerability", "exploitation", "patch_release"})


def _claims_more(affected, truth: role_rules.Found) -> bool:
    """A strong match that the roles show is not the organisation hit: a product or vendor of
    an incident whose victims are unknown is still what the incident is about, so it stays
    strong for a flaw (its tabs need it); for any other incident it is only incidental."""
    return truth.event_type not in FLAW_TYPES


def with_enrichment(facts: EventFacts, ai: dict | None, records=()) -> EventFacts:
    """Facts with the model's checked output laid over the rules' (see pipeline.enricher).

    The model's organisation fills only an unknown one and passes the extractor's guards
    (extractor.judged, #21): refused for a round-up or a reporter, agency, country or threat
    actor, and always a weak match. A round-up stays commentary whatever the model says."""
    if not ai or facts.placeholder:
        return facts
    roundup = bool(records) and classifier.is_roundup(records[0])
    facts = replace(facts, category=ai["category"], commentary=ai["commentary"] or roundup)
    facts = _with_model_truth(facts, ai, records)
    if facts.organization is None and ai["organization"] and records:
        proposed = extract_judged(ai["organization"], records[0])
        if proposed is not None:
            facts = replace(
                facts,
                organization=proposed.name,
                organization_key=proposed.key,
                logo=proposed.logo,
                people_use=proposed.people_use,
                organization_confidence=proposed.confidence,
            )
    return facts


def _with_model_truth(facts: EventFacts, ai: dict, records) -> EventFacts:
    """The model's event type and victim (#22), held to the rules' evidence:
    - its type is taken, except that it never turns research, an announcement, legal or policy
      news or commentary into an incident;
    - its victim is kept only when the words of a record bind that name to being breached,
      attacked or hit by the same check the rules use (pipeline.roles.victim_evidence); it is
      added beside the rules' victims and never replaces one."""
    kind = ai.get("event_type")
    truth = facts.roles or role_rules.Found(event_type=facts.event_type)
    if kind in role_rules.EVENT_TYPES and not (
        not facts.is_incident and kind not in role_rules.NOT_INCIDENTS
    ):
        truth = replace(truth, event_type=kind)
    victim = ai.get("victim")
    if victim and truth.event_type not in role_rules.NOT_INCIDENTS:
        evidenced = next((v for r in records for v in role_rules.victim_evidence(r, victim)), None)
        if evidenced and evidenced.name.casefold() not in {
            v.name.casefold() for v in truth.victims
        }:
            truth = replace(truth, victims=truth.victims + (evidenced,))
    if truth.event_type in role_rules.NOT_INCIDENTS:
        truth = replace(truth, victims=())
    facts = replace(
        facts,
        event_type=truth.event_type,
        is_incident=truth.is_incident,
        roles=truth,
        commentary=facts.commentary or truth.event_type == "commentary",
    )
    if truth.victims and facts.organization_confidence != "strong":
        affected = _affected(None, truth)
        facts = replace(
            facts,
            organization=affected.name,
            organization_key=affected.key,
            logo=affected.logo,
            people_use=affected.people_use,
            organization_confidence="strong",
        )
    return facts


def action_line_for(records, facts: EventFacts, ai: dict | None) -> str | None:
    """A source's structured required action first; else the model's, if the input stated it.

    An attacker's own words are never turned into advice: claim-only events get none from the
    model.
    """
    return action_for(records, facts, ai)[0]


def action_for(records, facts: EventFacts, ai: dict | None) -> tuple[str | None, int | None]:
    """The action line and the record whose words or field it comes from: a structured
    required action's record, or the earliest record (the one the model read)."""
    for record in records:
        stated = required_action_line([record])
        if stated:
            return stated, record.record_id
    if ai and ai["action_line"] and not facts.claim_only:
        return ai["action_line"], records[0].record_id if records else None
    return None, None


def refresh_event(conn: psycopg.Connection, event_id: int) -> EventFacts:
    records = storage.event_records(conn, event_id)
    _title_claim(conn, event_id, records)
    ai = storage.enrichment_of(conn, event_id)
    release = batches.describe(records, storage.event_batch_key(conn, event_id))
    rules = facts_for(records, release_kind=release.kind if release else None)
    facts = with_enrichment(rules, ai, records)
    tabs = tabs_for(facts)
    storage.save_classification(conn, event_id, facts, tabs, hit=organisation_hit(facts, tabs))
    storage.save_roles(conn, event_id, facts.roles or role_rules.Found(event_type=facts.event_type))
    storage.save_release(conn, event_id, release)
    storage.save_action_line(conn, event_id, *action_for(records, facts, ai))
    storage.save_plain_words(
        conn, event_id, plain_words.summary(records), plain_words.action(records)
    )
    save_substance(conn, event_id, records, facts)
    save_search_terms(conn, event_id, records, facts)
    # Commentary (newsletters, podcasts, opinion) is not an incident: no label and no score.
    # Decided by the rules' commentary flag, never the model's, as trust never comes from it.
    assessment = None if rules.commentary else verifier.assess(records, _registry(conn, records))
    storage.save_trust(conn, event_id, assessment)
    return facts


def _text_of(records) -> str:
    return " ".join(f"{r.headline} {r.excerpt}" for r in records if not impact_rules.is_claim(r))


def _title_claim(conn: psycopg.Connection, event_id: int, records) -> None:
    """An attacker claim's headline is our own template (pipeline.adapters), not a publisher's:
    an event led by one is titled with the claimed name cleaned (pipeline.claims), so a claim
    stored before the cleaning reads the same as one stored after it."""
    if not records:
        return
    lead = min(records, key=lambda r: (r.published_at, r.record_id or 0))
    metadata = lead.metadata or {}
    if lead.source_id != "ransomware-live" or not metadata.get("victim"):
        return
    title = claims.title_for(str(metadata.get("group") or ""), str(metadata["victim"]))
    if title != lead.headline:
        storage.set_event_title(conn, event_id, title)


def save_substance(conn: psycopg.Connection, event_id: int, records, facts: EventFacts) -> None:
    """Store what the event involved and who it affects (pipeline.impact, the model's checked
    additions laid over the rules'), the general guidance chosen for it (pipeline.guidance) and
    its verdict (pipeline.verdict)."""
    products = facts.roles.products if facts.roles else ()
    found = impact_rules.Impact()
    if facts.is_incident and not facts.commentary:
        found = impact_rules.extract(records, event_type=facts.event_type, products=products)
        found = impact_rules.with_model(found, storage.ai_impact_of(conn, event_id), records)
    storage.save_impact(conn, event_id, found)
    situation = guidance.situation_for(records, facts, found, is_claim=impact_rules.is_claim)
    storage.save_guidance(conn, event_id, guidance.choose(situation))
    storage.save_verdict(
        conn,
        event_id,
        verdict_rules.by_rules(
            event_type=facts.event_type,
            is_incident=facts.is_incident and not facts.commentary,
            impact=found,
            exploited=verdict_rules.confirmed_exploitation(records),
            claim_only=facts.claim_only,
            product=products[0]
            if products
            else (facts.roles.vendors[0] if facts.roles and facts.roles.vendors else None),
            people_use=verdict_rules.people_use(facts.roles),
            suspected=verdict_rules.suspected_exploitation(records),
            catalogued=verdict_rules.catalogued(records),
            hosted=guidance.hosted(_text_of(records), facts.roles),
            no_fix=bool(guidance.NO_FIX.search(_text_of(records))),
            blocked=bool(guidance.BLOCKED.search(_text_of(records))),
            named=bool(products)
            or bool(facts.roles and facts.roles.vendors)
            or guidance._is_product(facts.organization),
        ),
    )


def save_search_terms(conn: psycopg.Connection, event_id: int, records, facts: EventFacts) -> None:
    """Store the event's CVEs, threat actors and attack vector (pipeline.search_terms) and its
    full-text search document. Beyond the records' own words, the document names the catalog
    vendor of the affected product, so "Google" finds a Chrome flaw."""
    actors = search_terms.threat_actors(records)
    vector = search_terms.attack_vector(records)
    names = [*actors, vector or ""]
    entry = catalog.load().by_key(facts.organization_key) if facts.organization_key else None
    vendor = catalog.load().by_key(entry.vendor) if entry and entry.vendor else None
    if vendor:
        names.append(vendor.name)
    for record in records:
        for field in ("vendor", "product"):
            value = (record.metadata or {}).get(field)
            if isinstance(value, str):
                names.append(value)
    storage.save_search_terms(
        conn,
        event_id,
        cves=search_terms.cves(records),
        threat_actors=actors,
        attack_vector=vector,
        names=" ".join(names),
    )


def _registry(conn, records) -> dict[str, verifier.RegisteredSource]:
    rows = storage.registered_sources(conn, {r.source_id for r in records})
    return {
        source_id: verifier.RegisteredSource(
            name=r["name"],
            tier=Tier(r["tier"]),
            weight=r["weight"],
            government=r["government"],
            organization=r["organization"],
        )
        for source_id, r in rows.items()
    }


def refresh_all(conn: psycopg.Connection) -> int:
    """Re-derive every event's facts and tabs, e.g. after the rules or the dictionary change."""
    event_ids = storage.all_event_ids(conn)
    for event_id in event_ids:
        refresh_event(conn, event_id)
    return len(event_ids)
