"""Pipeline seam (#21): an incident is not named from a weak or incidental organisation match.

Real samples (fixtures/real/README.md, "Rebuilt for #21"): the four stories that were misnamed
on 2026-11-28 ("Windows supply chain attack", "Cloud One data breach", "In Other News data
breach", "Colorado data breach"), with their real headlines, excerpts and publisher tags.

A weak match keeps the incident in the feed under that name, but the incident is then named by
its publisher's headline and is not counted as that organisation being hit.
"""

from datetime import UTC, datetime

from compromised import storage
from compromised.pipeline import enricher, ingest
from compromised.pipeline.extractor import extract
from compromised.records import SourceRecord
from tests.pipeline.test_enrichment import FakeModel, valid_reply
from tests.samples import real_sample, sample_source

FETCHED_AT = datetime(2026, 11, 28, 17, 54, 8, tzinfo=UTC)

QDIR = "Q-Dir and DesktopOK Windows utilities compromised to push Python RAT"
AIR_FORCE = "Air Force Cloud One Breach: Updates Blocked, Migration Paused, Scope Unknown"
COLORADO = "100,000 Potentially Impacted by Colorado Data Breach"
IN_OTHER_NEWS = "In Other News: Tanker Cyberattacks, EU Quantum Act, New VirusTotal Capabilities"
ONEPASSWORD = "1Password customer data stolen after employee GitHub account breach"


def ingest_misnamed(conn):
    for source_id in ("bleepingcomputer", "securityaffairs", "securityweek"):
        ingest(
            conn,
            sample_source(source_id),
            real_sample(f"{source_id}-misnamed.xml"),
            fetched_at=FETCHED_AT,
        )


def event(conn, headline):
    [found] = [
        e
        for e in storage.list_events(conn, limit=100).events
        if headline in {s.headline for s in e.sources}
    ]
    return found


def test_a_product_named_as_the_platform_is_not_the_organisation_hit(conn):
    ingest_misnamed(conn)

    qdir = event(conn, QDIR)
    # "Windows utilities": Windows is where the utilities run, not what was compromised; the
    # incident is filed under the tampered software the headline names (2026-12-02 audit, #32).
    assert qdir.affected_organization == "Q-Dir"
    assert qdir.organization_confidence == "weak"
    assert qdir.organization_hit is False
    # Still a supply-chain incident on the feed, just not filed as Windows being hit.
    assert "all" in qdir.tabs


def test_a_publisher_tag_inside_another_organisations_name_is_weak(conn):
    ingest_misnamed(conn)

    air_force = event(conn, AIR_FORCE)
    # The tag "Cloud One" sits inside "Air Force Cloud One"; the publisher's tag "US air Force"
    # names whose platform it is.
    assert air_force.organization_confidence == "weak"
    assert air_force.organization_key is None
    assert air_force.organization_hit is False


def test_a_us_state_is_not_the_organisation_hit(conn):
    ingest_misnamed(conn)

    colorado = event(conn, COLORADO)
    # Since #22 the victim is what the excerpt says hackers breached, the state's app
    # myColorado; "Colorado Data Breach" in the headline names a state, never a victim.
    assert [v.name for v in colorado.roles.victims] == ["myColorado"]
    assert colorado.roles.victims[0].evidence.startswith("Hackers breached")
    assert colorado.affected_organization == "myColorado"
    assert colorado.organization_hit is True


def test_a_round_up_is_not_an_incident(conn):
    ingest_misnamed(conn)

    roundup = event(conn, IN_OTHER_NEWS)
    assert roundup.affected_organization == "unknown"
    assert roundup.commentary is True
    assert roundup.tabs == ()
    assert roundup.status is None  # not an incident: no trust label


def test_an_organisation_a_headline_makes_its_subject_is_a_strong_match(conn):
    ingest(
        conn,
        sample_source("bleepingcomputer"),
        real_sample("bleepingcomputer.xml"),
        fetched_at=FETCHED_AT,
    )

    onepassword = event(conn, ONEPASSWORD)
    assert onepassword.affected_organization == "1Password"
    assert onepassword.organization_confidence == "strong"
    assert onepassword.organization_hit is True


def test_the_models_organisation_cannot_name_a_round_up(conn):
    # Synthetic model reply: "Radware" appears in the round-up's real excerpt.
    model = FakeModel(
        lambda item: valid_reply(category="data_breach", affected_organization="Radware")
    )
    ingest(
        conn,
        sample_source("securityweek"),
        real_sample("securityweek-misnamed.xml"),
        fetched_at=FETCHED_AT,
        enricher=enricher.Enricher(model),
    )

    roundup = event(conn, IN_OTHER_NEWS)
    assert roundup.affected_organization == "unknown"
    assert roundup.tabs == ()


def test_the_models_organisation_is_a_weak_match(conn):
    # The rules name no organisation in this real Krebs headline; the model's name (synthetic
    # reply) is in it, so it is kept, but as a weak match: never counted as an organisation hit.
    model = FakeModel(
        lambda item: valid_reply(category="other", affected_organization="RansomwareHelp")
    )
    ingest(
        conn,
        sample_source("krebsonsecurity"),
        real_sample("krebsonsecurity.xml"),
        fetched_at=FETCHED_AT,
        enricher=enricher.Enricher(model),
    )

    indicted = event(conn, "CTO of ‘RansomwareHelp’ Indicted for Wire Fraud")
    assert indicted.affected_organization == "RansomwareHelp"
    assert indicted.organization_confidence == "weak"
    assert indicted.organization_hit is False


def record(headline: str, excerpt: str = "") -> SourceRecord:
    return SourceRecord(
        source_id="securityweek",
        guid=headline,
        canonical_url="https://example.invalid/" + str(abs(hash(headline))),
        original_url="https://example.invalid/",
        headline=headline,
        excerpt=excerpt,
        published_at=FETCHED_AT,
        fetched_at=FETCHED_AT,
    )


def test_a_catalog_product_that_is_also_an_ordinary_word_needs_its_vendor_named():
    # Synthetic headlines, no real sample has this case: "Outlook" is Microsoft's mail app only
    # when Microsoft is named too.
    alone = extract(record("Threat Outlook Survey Platform Breached, Respondent Data Stolen"))
    assert (alone.name, alone.key, alone.confidence) == ("Outlook", None, "weak")
    with_vendor = extract(record("Outlook flaw lets attackers read mail", "Microsoft fixed it."))
    assert (with_vendor.key, with_vendor.confidence) == ("outlook", "strong")


def test_a_catch_all_or_supply_chain_story_counts_as_a_hit_only_when_it_says_so(conn):
    # Real THN stories (fixtures/real/thehackernews-hit-rule.xml) that the rules file under
    # "other" or "supply chain" with a surely named organisation.
    ingest(
        conn,
        sample_source("thehackernews"),
        real_sample("thehackernews-hit-rule.xml"),
        fetched_at=FETCHED_AT,
    )

    hit = {e.title: e.organization_hit for e in storage.list_events(conn, limit=100).events}
    assert hit == {
        # Superseded by #22: the servers run Check Point's product at "22 distinct
        # organizations" the excerpt does not name; Check Point is the vendor, not hit.
        "Hackers Compromise 24 Check Point Management Servers in Suspected AI-Driven Attack"
        " Campaign": False,
        # A product announcement, a marketplace removing plugins, and a package-registry
        # campaign: nobody named was hit.
        "OpenAI and Cisco Unveil AI-Assisted Linux Security Tool to Block Exploits Before"
        " Patching": False,
        "WordPress Blocks Six Backdoored WP Connect Plugins Before Malicious Releases Go Live": False,
        "13 Malicious NuGet Packages Turn Fake .NET Job Assessments Into Malware Delivery Traps": False,
    }
