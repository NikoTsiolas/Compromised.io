"""Pipeline seam: attacker claims relayed by Ransomware.live that are placeholders or test entries
never become incidents, claimed names are shown without tickers, domains or glued text, and one
group's claims about one victim are one incident; two outlets' reports of one breach are one
incident (overnight audit 2026-12-02, finding 4).

The Ransomware.live rules are unchanged: only victim, group, country and date are kept; the
description is never stored; no leak-site link is kept. Every name here is synthetic; the shapes
are the real ones the audit found ("Company #286", "Coming Soon .... (test.org)", "(NASDAQ: X,
x.com)", "Joint Stock CompanyTACORP", one university claimed twice under two names).
"""

import pytest

from compromised import regroup, storage
from compromised.pipeline import adapters, claims
from tests.pipeline.test_incident_substance import record, store

ITEM = """<item><title>🏴‍☠️ {group} has just published a new victim : {victim}</title>
<link>https://www.ransomware.live/id/{n}</link>
<description>Attacker text that is never kept.</description>
<guid>https://www.ransomware.live/group/{slug}?{n}</guid><category>{country}</category>
<pubDate>Thu, 26 Nov 2026 14:47:48 +0000</pubDate></item>"""


def feed(*items) -> bytes:
    body = "".join(
        ITEM.format(group=g, victim=v, n=i, slug=g.casefold(), country="BE")
        for i, (g, v) in enumerate(items)
    )
    return f'<?xml version="1.0"?><rss version="2.0"><channel>{body}</channel></rss>'.encode()


def claim(victim, group="Somegroup", hours=0):
    return record(
        "ransomware-live",
        f"{group} claims {victim} as a ransomware victim",
        "",
        hours=hours,
        victim=victim,
        group=group,
        group_key=group.casefold(),
        country="BE",
        attacker_claim=True,
    )


# --- names ------------------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("raw", "clean"),
    [
        ("Acme Power Systems (NASDAQ: ACME, acme.example)", "Acme Power Systems"),
        ("Acme Holdings (acme.example)", "Acme Holdings"),
        ("Acme Holdings - acme.example", "Acme Holdings"),
        ("Example Joint Stock CompanyEXCORP", "Example Joint Stock Company EXCORP"),
        ("  Acme   Clinic, Inc. ", "Acme Clinic, Inc."),
        ("ACME GmbH", "ACME GmbH"),
        ("McAcme Foods", "McAcme Foods"),
    ],
)
def test_a_claimed_name_is_shown_without_tickers_domains_or_glued_text(raw, clean):
    assert claims.clean_victim(raw) == clean


@pytest.mark.parametrize(
    "name",
    [
        "Company #286",
        "Company 12",
        "Coming Soon .... (test.org)",
        "test",
        "Test Company",
        "victim.example",
        "N/A",
        "Unknown",
        "A**** S***",
        "....",
        "",
    ],
)
def test_placeholders_and_test_entries_are_recognised(name):
    assert claims.is_placeholder(name)


@pytest.mark.parametrize(
    "name", ["Acme Clinic", "Testa Rossa Motors", "Comingsoon Bakery", "Company Shop Ltd"]
)
def test_real_names_are_not_placeholders(name):
    assert not claims.is_placeholder(name)


# --- ingestion --------------------------------------------------------------------------------


def test_the_feed_drops_placeholders_and_cleans_names():
    items = adapters.parse_ransomware_live(
        feed(
            ("Somegroup", "Company #286"),
            ("Othergroup", "Coming Soon .... (test.org)"),
            ("Somegroup", "Acme Power Systems (NASDAQ: ACME, acme.example)"),
        )
    )
    assert [i.metadata["victim"] for i in items] == ["Acme Power Systems"]
    assert items[0].title == "Somegroup claims Acme Power Systems as a ransomware victim"
    assert "acme.example" not in str(items[0])


# --- stored claims ------------------------------------------------------------------------------


def test_a_stored_placeholder_claim_is_not_an_incident(conn):
    event_id = store(conn, claim("Company #286"))
    event = storage.get_event(conn, event_id)
    assert not event.tabs and not event.is_incident
    assert storage.verdict_of(conn, event_id) is None


def test_a_stored_claim_shows_the_cleaned_name(conn):
    event_id = store(conn, claim("Acme Power Systems (NASDAQ: ACME, acme.example)"))
    event = storage.get_event(conn, event_id)
    assert event.title == "Somegroup claims Acme Power Systems as a ransomware victim"
    assert [v.name for v in event.roles.victims] == ["Acme Power Systems"]
    assert event.affected_organization == "Acme Power Systems"


# --- duplicates ---------------------------------------------------------------------------------


def test_one_groups_claims_about_one_victim_are_one_incident(conn):
    first = store(conn, claim("Acme University", hours=0))
    second = store(conn, claim("Acme University of Applied Sciences", hours=20))
    assert first == second
    assert len(storage.event_records(conn, first)) == 2


def test_another_groups_claim_or_another_victim_stays_apart(conn):
    first = store(conn, claim("Acme University"))
    assert store(conn, claim("Acme University", group="Othergroup", hours=2)) != first
    assert store(conn, claim("Acme Hospital", hours=3)) != first
    assert store(conn, claim("Acme", hours=4)) != first  # one word is too little to tell


def test_a_claim_weeks_later_is_a_new_incident(conn):
    first = store(conn, claim("Acme University"))
    assert store(conn, claim("Acme University", hours=24 * 30)) != first


def test_regrouping_merges_stored_duplicate_claims(conn):
    first = store(conn, claim("Acme University"))
    later = claim("Acme University of Applied Sciences", hours=20)
    for_new = storage.create_event(conn, later)
    storage.insert_record(conn, later, for_new)
    storage.refresh_event_header(conn, for_new)
    result = regroup.regroup(conn)
    assert (for_new, first) in result.merged
    assert regroup.regroup(conn).merged == []


def test_two_outlets_reports_of_one_breach_named_differently_are_one_incident(conn):
    # Real shape: BleepingComputer filed it under the US Air Force, Security Affairs under
    # "Cloud One"; seven minutes apart, sharing only the names "Air Force" and "Cloud One".
    first = store(
        conn,
        record(
            "bleepingcomputer",
            "US Acme Agency cloud platform reportedly hacked in latest federal breach",
            "Hackers have reportedly breached the US Acme Agency's Skyline Hub computing"
            " platform, adding to a recent wave of attacks.",
        ),
    )
    second = store(
        conn,
        record(
            "securityaffairs",
            "Acme Agency Skyline Hub Breach: Updates Blocked, Migration Paused, Scope Unknown",
            "Reuters reports a breach of the US Acme Agency's Skyline Hub. The scope, attackers"
            " and data stolen remain unknown.",
            hours=0.1,
        ),
    )
    assert first == second


def test_a_publisher_naming_itself_ties_nothing_together(conn):
    # Real shape: two Cisco Talos posts a day apart, one on a threat group and one on an OpenJDK
    # flaw (merged into the flaw by "Cisco Talos" alone before this rule).
    first = store(
        conn,
        record(
            "darkreading",
            "Acme Runtime Flaw Lets Attackers Take Over Servers",
            "Cisco Talos is tracking the disclosure of a critical flaw in Acme Runtime.",
        ),
    )
    second = store(
        conn,
        record(
            "cisco-talos",
            "UAT-0000: Threat group blends resilience with infostealing",
            "Cisco Talos discovered infrastructure of a threat group it is tracking.",
            hours=20,
        ),
    )
    assert first != second
