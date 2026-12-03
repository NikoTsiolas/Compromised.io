"""Pipeline seam: the third audit round (2026-12-02), replayed from stored records
(tests/fixtures/real/audit-round3-2026-12-02.json, keyed by the event ids they had on the preview
database). Same principle: state only what a stored source states, and name what a reader would
recognise.
"""

import json
from datetime import datetime
from functools import cache
from pathlib import Path

import pytest

from compromised import sources, storage, substance
from compromised.pipeline import deduplicator, guidance, scope, verdict
from compromised.records import SourceRecord

FIXTURE = Path(__file__).parents[1] / "fixtures" / "real" / "audit-round3-2026-12-02.json"


@cache
def _raw() -> dict:
    return json.loads(FIXTURE.read_text("utf-8"))


def records(event: int) -> list[SourceRecord]:
    return [
        SourceRecord(
            source_id=r["source_id"],
            guid=r["guid"],
            canonical_url=r["canonical_url"],
            original_url=r["canonical_url"],
            headline=r["headline"],
            excerpt=r["excerpt"],
            published_at=datetime.fromisoformat(r["published_at"]),
            fetched_at=datetime.fromisoformat(r["published_at"]),
            metadata=r["metadata"],
            cves=tuple(r["cves"]),
        )
        for r in _raw()[str(event)]
    ]


def ingest(conn, *events: int) -> list[int]:
    for source in sources.REGISTRY:
        storage.upsert_source(conn, source)
    stored = []
    for event in events:
        for r in records(event):
            assigned = deduplicator.assign(conn, r)
            scope.refresh_event(conn, assigned.event_id)
            stored.append((r.source_id, r.guid))
    return [
        conn.execute(
            "select event_id from source_records where source_id = %s and guid = %s", key
        ).fetchone()[0]
        for key in stored
    ]


def view(conn, event_id):
    e = storage.get_event(conn, event_id)
    v = storage.verdict_of(conn, event_id)
    g = storage.guidance_of(conn, event_id)
    steps = (
        guidance.render(g["playbook"], g["step_ids"], g["organisation"], g["product"]) if g else []
    )
    return e, v, (g["playbook"] if g else None), steps


def titles(steps):
    return [s["title"] for s in steps]


def text(steps):
    return " ".join(f"{s['title']} {s['detail']}" for s in steps)


# --- grouping and related -------------------------------------------------------------------------


@pytest.mark.parametrize(("event", "name"), [(40, "Drupal Core"), (38, "Juniper Networks")])
def test_a_round_up_names_no_product_for_another_incident(conn, event, name):
    for event_id in set(ingest(conn, event)):
        assert name not in [p.name for p in storage.get_event(conn, event_id).roles.products]


def test_a_threat_report_naming_many_flaws_links_to_none_by_cve(conn):
    ids = ingest(conn, 172, 137)
    report = storage.get_event(conn, ids[0])
    shared = [r["shared"] for r in substance.related(conn, report, exclude=[])]
    assert not any(s["kind"] == "cve" for s in shared)


def test_a_catalog_entry_joins_the_press_story_that_names_its_product(conn):
    story, entry = ingest(conn, 69, 397)
    assert story == entry
    _, _, playbook, steps = view(conn, story)
    assert playbook == "workplace-software"
    assert "MONAI Label" in text(steps)


def test_hex_package_managers_breach_reported_twice_is_one_incident(conn):
    assert len(set(ingest(conn, 44, 22))) == 1  # in publication order


def test_another_flaw_in_the_same_product_stays_its_own_incident(conn):
    ids = ingest(conn, 49, 397)
    assert len(set(ids)) == 2


# --- product names in steps -----------------------------------------------------------------------


@pytest.mark.parametrize(
    ("event", "first"),
    [
        (419, "Update Windows"),
        (438, "Update Microsoft Office"),
        (414, "Update iOS, macOS, Safari and watchOS now"),  # the catalog's names in the excerpt
        (405, "At work, tell your IT team"),
    ],
)
def test_steps_name_the_product_family_a_person_recognises(conn, event, first):
    _, _, _, steps = view(conn, ingest(conn, event)[0])
    assert steps[0]["title"] == first
    assert "the affected software" not in text(steps)


def test_15_drupal_is_named_in_plain_advice(conn):
    e, _, _, _ = view(conn, ingest(conn, 15)[0])
    assert e.action_plain.startswith("Install the latest Drupal Core update from Drupal")
    assert "Drupal Core" in e.plain_summary


def test_24_a_long_catalog_name_is_shortened_in_steps(conn):
    _, _, _, steps = view(conn, ingest(conn, 24)[0])
    assert "Hewlett Packard Enterprise (HPE) Juniper Session Smart Conductor and" not in text(steps)


def test_77_nuget_packages_are_not_dotnet(conn):
    e, _, _, steps = view(conn, ingest(conn, 77)[-1])
    assert ".NET" not in [p.name for p in e.roles.products]
    assert "Remove .NET" not in text(steps)


def test_32_windows_utilities_are_not_filed_under_windows(conn):
    e, _, _, _ = view(conn, ingest(conn, 32)[-1])
    assert e.affected_organization != "Windows"


@pytest.mark.parametrize("event", [414, 405])
def test_a_catalog_entry_rests_on_its_basis(conn, event):
    _, v, _, _ = view(conn, ingest(conn, event)[0])
    assert v["basis"]


# --- names the sources give -----------------------------------------------------------------------


@pytest.mark.parametrize(
    ("event", "name"), [(17, "Linux"), (60, "binary-parser"), (147, "OpenJDK")]
)
def test_a_flaw_named_in_the_headline_is_named(conn, event, name):
    _, v, _, steps = view(conn, ingest(conn, event)[0])
    assert v["reason"] != verdict.REASONS["unnamed_flaw"]
    assert name in text(steps)


# --- playbooks and reasons --------------------------------------------------------------------------


@pytest.mark.parametrize("event", [45, 68, 168])
def test_no_consumer_account_steps_where_no_account_is_involved(conn, event):
    _, _, _, steps = view(conn, ingest(conn, event)[0])
    assert "turn-on-two-step" not in [s["id"] for s in steps]
    assert "change-reused-passwords" not in [s["id"] for s in steps]


def test_68_a_flaw_that_could_expose_data_is_a_flaw(conn):
    e, _, _, _ = view(conn, ingest(conn, 68)[0])
    assert e.event_type == "vulnerability"


def test_168_the_name_is_spelled_as_its_owner_spells_it(conn):
    e, _, _, _ = view(conn, ingest(conn, 168)[0])
    assert e.affected_organization == "eMudhra"


def test_47_releases_blocked_before_going_live_ask_nothing(conn):
    _, v, _, steps = view(conn, ingest(conn, 47)[0])
    assert v["level"] == "no_action"
    assert "remove-it" not in [s["id"] for s in steps]


def test_62_an_end_of_life_library_is_stopped_not_updated(conn):
    _, _, _, steps = view(conn, ingest(conn, 62)[-1])
    ids = [s["id"] for s in steps]
    assert "stop-using" in ids
    assert not {"update-first-when-exploited", "if-you-run-it-yourself", "update-now"} & set(ids)


def test_54_a_cloud_service_flaw_is_hosted(conn):
    _, v, playbook, _ = view(conn, ingest(conn, 54)[0])
    assert playbook == "hosted-service"
    assert v["reason"] == verdict.REASONS["hosted"]


def test_1_business_records_and_emails_are_said_as_such(conn):
    _, v, _, _ = view(conn, ingest(conn, 1)[0])
    assert "customers' personal details" not in v["reason"]
    assert "email addresses" in v["reason"]


def test_21_user_uploaded_data_is_data_involved(conn):
    _, v, _, _ = view(conn, ingest(conn, 21)[0])
    assert v["level"] == "worth_checking"


@pytest.mark.parametrize("event", [133, 31, 87, 100, 111, 121, 75])
def test_explainers_trends_and_case_studies_get_no_verdict(conn, event):
    event_id = ingest(conn, event)[0]
    assert storage.verdict_of(conn, event_id) is None
    assert storage.guidance_of(conn, event_id) is None


# --- text -------------------------------------------------------------------------------------------


def test_9_uncountable_data_takes_was(conn):
    _, v, _, _ = view(conn, ingest(conn, 9)[0])
    assert " info were " not in v["reason"]


def test_4_a_name_ending_in_s_takes_an_apostrophe_only():
    assert guidance.fill("{organisation}'s site", "Department for Work and Pensions", None) == (
        "Department for Work and Pensions' site"
    )


def test_57_a_catalogued_flaw_found_in_a_breach_is_labelled_as_exploitation(conn):
    e, _, _, _ = view(conn, ingest(conn, 57)[0])
    assert e.event_type == "exploitation"
    assert not any("Vulnerability" in r.name for r in e.roles.reporters)


@pytest.mark.parametrize("event", [69, 24, 15])
def test_reporters_are_never_phrases_or_products(conn, event):
    e, _, _, _ = view(conn, ingest(conn, event)[0])
    products = " ".join(p.name for p in e.roles.products)
    for r in e.roles.reporters:
        assert r.name not in {"AI Agents"}
        assert r.name not in products
        assert "Exploit" not in r.name and "Vulnerability" not in r.name


def test_63_a_dotted_name_is_never_cut_at_its_dot(conn):
    e, _, _, _ = view(conn, ingest(conn, 63)[0])
    assert "GL" not in [p.name for p in e.roles.products]
    assert e.affected_organization != "GL"


def test_40_a_flaw_is_filed_under_its_product_not_a_round_ups_other_names(conn):
    ids = ingest(conn, 40)
    e = storage.get_event(conn, ids[0])
    assert e.affected_organization == "GeoServer"


def test_134_a_patch_tuesday_story_inside_links_no_other_makers_flaw(conn):
    ids = ingest(conn, 134)
    outlook = ids[0]
    shared = [
        r["shared"] for r in substance.related(conn, storage.get_event(conn, outlook), exclude=[])
    ]
    assert "CVE-2026-125350" not in [s["value"] for s in shared]
