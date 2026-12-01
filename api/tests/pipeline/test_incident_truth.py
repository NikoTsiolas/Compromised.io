"""Pipeline seam (#22): roles, event types and evidence for every label.

Real samples: the records the outside review of 2026-12-01 named, taken from the hand-reviewed
set (fixtures/real/hand-reviewed.json), stored the way the worker stores them (grouping, then
the event's facts derived from all of its records).
"""

import json
from dataclasses import replace
from datetime import datetime

from compromised import regroup, sources, storage
from compromised.pipeline import deduplicator, scope
from compromised.records import SourceRecord
from tests import hand_reviewed
from tests.samples import FIXTURES

OPENAI_CISCO = (
    "OpenAI and Cisco Unveil AI-Assisted Linux Security Tool to Block Exploits Before Patching"
)
OKTA = "Okta Links ShinyHunters-Associated Vishing Group to New INCEPTION Data Leak Site"
NUGET_THN = "13 Malicious NuGet Packages Turn Fake .NET Job Assessments Into Malware Delivery Traps"
NUGET_DR = "Attackers Target .NET Developers With Poisoned Job Assessments"
COLLEGE_BOARD = "College Board confirms data breach after unauthorized password changes"


def records(*headlines):
    by_headline = {c.record.headline: c.record for c in hand_reviewed.load()}
    return [by_headline[h] for h in headlines]


def store(conn, *headlines):
    """Store real records in publication order, as the worker would, and refresh each event."""
    for source in sources.REGISTRY:
        storage.upsert_source(conn, source)
    for record in sorted(records(*headlines), key=lambda r: r.published_at):
        assignment = deduplicator.assign(conn, record)
        scope.refresh_event(conn, assignment.event_id)


def event(conn, headline):
    [found] = [
        e
        for e in storage.list_events(conn, limit=100).events
        if headline in {s.headline for s in e.sources}
    ]
    return found


def test_a_product_announcement_is_not_an_incident(conn):
    store(conn, OPENAI_CISCO)

    launch = event(conn, OPENAI_CISCO)
    assert launch.event_type == "announcement"
    assert launch.is_incident is False
    assert launch.tabs == ()
    assert launch.roles.victims == ()
    assert {v.name for v in launch.roles.vendors} >= {"OpenAI", "Cisco"}
    assert launch.organization_hit is False


def test_a_threat_intelligence_report_names_its_reporter_not_a_victim(conn):
    store(conn, OKTA)

    report = event(conn, OKTA)
    assert report.event_type == "research"
    assert report.is_incident is False
    assert report.tabs == ("research",)
    assert report.roles.victims == ()
    [okta] = report.roles.reporters
    assert okta.name == "Okta"
    # The evidence: the record and the words that make Okta the reporter.
    assert okta.record_id == report.sources[0].record_id
    assert "Okta Links" in okta.evidence
    assert report.organization_hit is False
    assert report.affected_organization == "unknown"


def test_a_breach_names_its_victim_with_the_words_that_say_so(conn):
    store(conn, COLLEGE_BOARD)

    breach = event(conn, COLLEGE_BOARD)
    assert breach.event_type == "breach"
    assert breach.is_incident is True
    [victim] = breach.roles.victims
    assert victim.name == "College Board"
    assert victim.evidence == "College Board confirms data breach"
    assert victim.field is None
    assert breach.organization_hit is True


def test_one_campaign_reported_by_two_outlets_is_one_incident(conn):
    store(conn, NUGET_THN, NUGET_DR)

    campaign = event(conn, NUGET_THN)
    assert {s.headline for s in campaign.sources} == {NUGET_THN, NUGET_DR}
    assert campaign.event_type == "supply_chain"
    # .NET is the platform the packages target: a product, never a victim.
    assert campaign.roles.victims == ()
    assert campaign.organization_hit is False


QDIR_BC = "Q-Dir and DesktopOK Windows utilities compromised to push Python RAT"
QDIR_THN = (
    "Hackers Trojanize Official Q-Dir and DesktopOK Downloads to Deliver Remote Access Malware"
)
CACTI_BC = "Unpatched Cacti zero-day with public PoC gives remote code execution"
CACTI_THN = "Unpatched Cacti Zero-Day Enables RCE in Just Four HTTP Requests via Guest Access"


def store_shared_terms_samples(conn):
    """Real records (fixtures/real/shared-terms.json): BleepingComputer filed the Q-Dir story
    under Windows (a weak, platform match) and The Hacker News under no organisation; neither
    Cacti story names a catalog organisation. Same-organisation grouping cannot compare them."""
    for source in sources.REGISTRY:
        storage.upsert_source(conn, source)
    doc = json.loads((FIXTURES / "real" / "shared-terms.json").read_text("utf-8"))
    for raw in sorted(doc["records"], key=lambda r: r["published_at"]):
        record = SourceRecord(
            **{
                **raw,
                "published_at": datetime.fromisoformat(raw["published_at"]),
                "fetched_at": datetime.fromisoformat(raw["fetched_at"]),
                "cves": tuple(raw["cves"]),
            }
        )
        scope.refresh_event(conn, deduplicator.assign(conn, record).event_id)


def test_two_outlets_sharing_distinctive_terms_become_one_incident(conn):
    store_shared_terms_samples(conn)

    events = storage.list_events(conn, limit=100).events
    assert sorted(sorted(s.headline for s in e.sources) for e in events) == sorted(
        [sorted([QDIR_BC, QDIR_THN]), sorted([CACTI_BC, CACTI_THN])]
    )


def test_the_regroup_command_merges_a_campaign_stored_as_two_incidents_and_redirects(conn):
    # As stored on 2026-11-28: two incidents for one campaign (grouped before #22's rule).
    for source in sources.REGISTRY:
        storage.upsert_source(conn, source)
    first, second = sorted(records(NUGET_DR, NUGET_THN), key=lambda r: r.published_at)
    kept = storage.create_event(conn, first)
    storage.insert_record(conn, first, kept)
    split = storage.create_event(conn, second)
    storage.insert_record(conn, second, split)

    result = regroup.regroup(conn)

    assert result.merged == [(split, kept)]
    [campaign] = storage.list_events(conn, limit=100).events
    assert campaign.id == kept
    assert storage.event_redirect(conn, split) == kept
    assert regroup.regroup(conn).merged == []  # repeatable: a second run moves nothing


# --- the model's proposals (#22, pipeline.enricher) -------------------------------------------


def enrich(conn, reply):
    """Enrich every stored event with one fake-model reply (synthetic reply text)."""
    from compromised.pipeline import enricher
    from tests.pipeline.test_enrichment import FakeModel, valid_reply

    model = FakeModel(lambda item: valid_reply(**reply))
    enricher.Enricher(model).enrich_pending(conn)


def test_the_model_cannot_make_a_reporter_a_victim(conn):
    store(conn, OKTA)

    # The model asserts a breach at Okta; nothing in the record says Okta was breached.
    enrich(conn, {"event_type": "breach", "victim": "Okta", "category": "data_breach"})

    report = event(conn, OKTA)
    assert report.enrichment == "ai"  # the reply was accepted; only its victim was dropped
    assert report.roles.victims == ()
    # Research stays research: the model never turns a non-incident into an incident.
    assert (report.event_type, report.is_incident) == ("research", False)
    assert report.organization_hit is False


def test_the_model_cannot_make_an_announcement_a_breach_at_its_vendor(conn):
    store(conn, OPENAI_CISCO)

    enrich(conn, {"event_type": "breach", "victim": "OpenAI", "category": "data_breach"})

    launch = event(conn, OPENAI_CISCO)
    assert launch.enrichment == "ai"
    assert (launch.event_type, launch.is_incident, launch.roles.victims) == (
        "announcement",
        False,
        (),
    )
    assert launch.tabs == ()


def test_a_model_victim_the_words_do_not_bind_to_a_breach_is_dropped(conn):
    # A real incident whose excerpt names Equinor and Skagerak Energi as affected by a flaw:
    # "affected" by a flaw is not wording that says they were breached or attacked.
    store(
        conn, "Microsoft Fixes Azure API Management Classic Flaw as Actor Targets Customer Secrets"
    )

    enrich(conn, {"event_type": "exploitation", "victim": "Equinor"})

    flaw = event(
        conn, "Microsoft Fixes Azure API Management Classic Flaw as Actor Targets Customer Secrets"
    )
    assert flaw.enrichment == "ai"
    assert flaw.roles.victims == ()
    assert flaw.organization_hit is False


def test_a_model_victim_is_kept_only_with_the_words_that_bind_it(conn, tmp_path):
    # Synthetic: a title-case headline whose capitalised name the rules alone do not trust.
    headline = "[Synthetic test item] Contoso Pharmacy Hacked, Prescriptions Exposed"
    record = replace(
        records(COLLEGE_BOARD)[0],
        guid="synthetic-contoso",
        canonical_url="https://example.com/synthetic-contoso",
        original_url="https://example.com/synthetic-contoso",
        headline=headline,
        excerpt="[Synthetic test item] A synthetic excerpt with no names.",
    )
    for source in sources.REGISTRY:
        storage.upsert_source(conn, source)
    scope.refresh_event(conn, deduplicator.assign(conn, record).event_id)
    assert event(conn, headline).roles.victims == ()

    enrich(conn, {"event_type": "breach", "victim": "Contoso Pharmacy"})

    [victim] = event(conn, headline).roles.victims
    assert (victim.name, victim.evidence) == ("Contoso Pharmacy", "Contoso Pharmacy Hacked")
    assert event(conn, headline).organization_hit is True
