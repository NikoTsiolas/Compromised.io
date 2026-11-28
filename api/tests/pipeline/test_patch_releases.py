"""Pipeline seam (#21): a vendor's patch release is one incident per product per release day,
holding its flaws as members; flaws already being exploited stay visible as incidents of their
own; CISA KEV's same-day batches for one product are grouped the same way.

Real samples (fixtures/real/README.md, "Rebuilt for #21"): every Microsoft entry and every KEV
entry the project stored on 2026-11-28 from its first real polls. Expected values were counted by
hand from those files (see the comments beside each).
"""

from dataclasses import replace
from datetime import UTC, datetime, timedelta

from compromised import regroup, storage
from compromised.pipeline import deduplicator, ingest, msrc, scope
from compromised.sources import by_id
from tests.samples import real_sample

FETCHED_AT = datetime(2026, 11, 28, 19, 54, 32, tzinfo=UTC)


def ingest_msrc_month(conn, fetched_at=FETCHED_AT):
    return ingest(
        conn,
        by_id("msrc-update-guide"),
        real_sample("msrc-month-2026-11.xml"),
        fetched_at=fetched_at,
        ratings=msrc.parse_ratings(real_sample("msrc-month-2026-11-sug.json")),
    )


def ingest_kev_month(conn, fetched_at=FETCHED_AT):
    return ingest(
        conn, by_id("cisa-kev"), real_sample("cisa-kev-month-2026-11.json"), fetched_at=fetched_at
    )


def all_events(conn):
    return storage.list_events(conn, limit=100).events


def by_title(conn):
    return {e.title: e for e in all_events(conn)}


def test_a_month_of_real_microsoft_entries_becomes_a_handful_of_release_incidents(conn):
    ingest_msrc_month(conn)

    events = by_title(conn)
    # 59 entries: on 10 Nov 33 critical Windows flaws, 22 critical Office flaws (Excel 12,
    # Word 4, Outlook 3, Office 2, PowerPoint 1), one critical Defender flaw, one critical
    # Active Directory Domain Services flaw and one exploited Outlook flaw rated Moderate; on
    # 24 Nov one critical Visio flaw.
    assert len(events) == 6
    windows = events[
        "Microsoft's security updates for Windows, 10 November 2026: 33 critical flaws"
    ]
    office = events[
        "Microsoft's security updates for Microsoft Office, 10 November 2026: 22 critical flaws"
    ]
    assert len(windows.sources) == 33
    assert len(windows.cves) == 33
    assert len(office.sources) == 22
    assert sum(len(e.sources) for e in events.values()) == 59


def test_a_release_carries_a_summary_line_built_from_counts(conn):
    ingest_msrc_month(conn)

    office = by_title(conn)[
        "Microsoft's security updates for Microsoft Office, 10 November 2026: 22 critical flaws"
    ]
    assert office.release_kind == "patch_release"
    assert office.release_summary == (
        "22 flaws rated critical by Microsoft, fixed by its 10 November 2026 security updates."
        " Parts affected: Excel 12, Word 4, Outlook 3, Office 2, PowerPoint 1."
    )
    assert office.tabs == ("all", "update-now")


def test_an_exploited_flaw_stays_an_incident_of_its_own_under_attack(conn):
    ingest_msrc_month(conn)

    under_attack = storage.list_events(conn, tab="under-attack").events
    # The one entry Microsoft reports exploited: an Outlook spoofing flaw rated Moderate.
    [exploited] = under_attack
    assert exploited.cves == ("CVE-2026-124194",)
    assert exploited.title.startswith("Microsoft Update Guide: Microsoft Outlook")
    assert exploited.release_kind is None
    office = next(e for e in all_events(conn) if e.release_kind and "Office" in e.title)
    assert "CVE-2026-124194" not in office.cves


def test_a_single_flaw_in_its_release_keeps_its_own_headline(conn):
    ingest_msrc_month(conn)

    visio = [e for e in all_events(conn) if "Visio" in e.title]
    assert [e.title for e in visio] == [
        (
            "Microsoft Update Guide: Microsoft Office Visio Remote Code Execution Vulnerability"
            " (CVE-2026-112732)"
        )
    ]
    assert visio[0].release_kind is None


def test_cisa_kev_entries_added_together_for_one_product_become_one_incident(conn):
    ingest_kev_month(conn)

    events = all_events(conn)
    # 44 real entries. Same-day batches for one vendor product: Mitel MiCollab 5 (25 Nov),
    # Danfoss AK-SM 800A Series 3 (25 Nov), Ivanti Connect Secure 2 (30 Oct), OSGeo GeoServer 2
    # (27 Nov); every other entry stands alone. 44 - (4 + 2 + 1 + 1) = 36 incidents.
    assert len(events) == 36
    [mitel] = [e for e in events if e.release_kind and "MiCollab" in e.title]
    assert mitel.title == (
        "5 exploited flaws in Mitel MiCollab added to CISA's Known Exploited Vulnerabilities"
        " catalog"
    )
    assert len(mitel.cves) == 5
    assert mitel.release_summary == (
        "CISA listed 5 flaws in Mitel MiCollab as exploited by attackers on 25 November 2026."
    )
    # Barracuda's "Multiple Products" and "Email Security Gateway (ESG)" entries of 9 Nov are
    # different products and stay apart.
    assert len([e for e in events if "Barracuda" in e.title]) == 2


def test_a_flaw_microsoft_later_reports_exploited_leaves_its_release(conn):
    ingest_msrc_month(conn)
    # A later lookup reports one of the 33 Windows flaws (CVE-2026-109459, Message Queuing) as
    # exploited. Synthetic change to a real rating; the record itself never changes.
    ratings = msrc.parse_ratings(real_sample("msrc-month-2026-11-sug.json"))
    ratings["CVE-2026-109459"] = replace(ratings["CVE-2026-109459"], exploited=True)
    ingest(
        conn,
        by_id("msrc-update-guide"),
        real_sample("msrc-month-2026-11.xml"),
        fetched_at=FETCHED_AT + timedelta(hours=1),
        ratings=ratings,
    )

    events = by_title(conn)
    assert "Microsoft's security updates for Windows, 10 November 2026: 32 critical flaws" in events
    under_attack = {e.cves for e in storage.list_events(conn, tab="under-attack").events}
    assert under_attack == {("CVE-2026-124194",), ("CVE-2026-109459",)}


def split_into_one_event_per_flaw(conn):
    """The state of a database filled before #21: each flaw an event of its own, no batch."""
    for event in all_events(conn):
        for source in event.sources[1:]:
            deduplicator.move_record(conn, source.record_id)
    for event in all_events(conn):
        conn.execute("update events set batch_key = null where id = %s", (event.id,))
        scope.refresh_event(conn, event.id)


def test_regrouping_turns_per_flaw_incidents_into_releases_and_old_links_redirect(conn):
    ingest_msrc_month(conn)
    split_into_one_event_per_flaw(conn)
    old = all_events(conn)
    assert len(old) == 59

    result = regroup.regroup(conn)

    assert result.moved == 53  # 59 entries into 6 incidents
    events = all_events(conn)
    assert len(events) == 6
    kept = {e.id for e in events}
    windows = by_title(conn)[
        "Microsoft's security updates for Windows, 10 November 2026: 33 critical flaws"
    ]
    for event in old:
        if event.id not in kept:
            # Every old address leads, in one hop, to the incident now holding its flaw.
            target = storage.event_redirect(conn, event.id)
            assert target in kept
            if "Windows" in event.affected_organization and event.cves[0] in windows.cves:
                assert target == windows.id


def test_regrouping_again_changes_nothing(conn):
    ingest_msrc_month(conn)
    split_into_one_event_per_flaw(conn)
    regroup.regroup(conn)
    before = [(e.id, e.title, e.cves) for e in all_events(conn)]

    assert regroup.regroup(conn).moved == 0
    assert [(e.id, e.title, e.cves) for e in all_events(conn)] == before
