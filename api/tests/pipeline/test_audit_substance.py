"""Pipeline seam: the incidents the 2026-12-02 audits found wrong, replayed from their stored
records (tests/fixtures/real/audit-2026-12-02.json, keyed by the event id they had then).

One principle runs through them: a verdict reason, a step and a match state only what a stored
source states. When the product, the exploitation or the data is not confidently known, the
answer names no product and claims no exploitation; research, commentary, round-ups and policy
stories get no verdict and no steps.
"""

import json
import re
from datetime import datetime
from functools import cache
from pathlib import Path

import pytest

from compromised import sources, storage
from compromised.pipeline import deduplicator, guidance, scope, verdict
from compromised.records import SourceRecord
from tests.pipeline.test_incident_substance import record, store

FIXTURE = Path(__file__).parents[1] / "fixtures" / "real" / "audit-2026-12-02.json"
ATTACKERS_USING = re.compile(r"attackers (?:are )?(?:already )?us(?:e|ing)", re.IGNORECASE)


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
    """Store the cited events' records as the worker would; each record's event id."""
    for source in sources.REGISTRY:
        storage.upsert_source(conn, source)
    out = []
    for event in events:
        for r in records(event):
            assigned = deduplicator.assign(conn, r)
            scope.refresh_event(conn, assigned.event_id)
            out.append(assigned.event_id)
    return [storage.record_event(conn, rid) for rid in _record_ids(conn, len(out))]


def _record_ids(conn, n):
    rows = conn.execute("select id from source_records order by id desc limit %s", (n,)).fetchall()
    return [r[0] for r in reversed(rows)]


def one(conn, event: int) -> int:
    ids = ingest(conn, event)
    assert len(set(ids)) == 1, f"event {event} split into {set(ids)}"
    return ids[0]


def shown(conn, event_id):
    """(verdict row, playbook id, rendered steps, product role names) as a reader sees them."""
    row = storage.verdict_of(conn, event_id)
    g = storage.guidance_of(conn, event_id)
    steps = (
        guidance.render(g["playbook"], g["step_ids"], g["organisation"], g["product"]) if g else []
    )
    event = storage.get_event(conn, event_id)
    return row, (g["playbook"] if g else None), steps, [p.name for p in event.roles.products]


def text_of(steps) -> str:
    return " ".join(f"{s['title']} {s['detail']} {s['why']}" for s in steps)


# --- overclaims ---------------------------------------------------------------------------------


def test_72_whatsapp_suspected_use_is_said_as_suspected_and_the_step_names_the_app_store(conn):
    row, _, steps, products = shown(conn, one(conn, 72))
    assert products == ["WhatsApp"]
    assert row["level"] == "worth_checking"
    assert not ATTACKERS_USING.search(row["reason"])
    assert "suspect" in row["reason"]
    assert steps[0]["title"] == "Update WhatsApp from your app store"
    assert "Play Store" in steps[0]["detail"] and "App Store" in steps[0]["detail"]
    assert not ATTACKERS_USING.search(text_of(steps))


def test_399_a_hard_coded_credentials_flaw_is_not_passwords_taken(conn):
    row, playbook, _, _ = shown(conn, one(conn, 399))
    assert "passwords" not in row["reason"].lower()
    assert playbook == "workplace-software"


def test_34_an_unpatched_zero_day_with_a_public_poc_is_not_update_now(conn):
    row, _, steps, _ = shown(conn, one(conn, 34))
    assert row["level"] == "worth_checking"
    assert not ATTACKERS_USING.search(row["reason"])
    ids = [s["id"] for s in steps]
    assert "no-fix-yet" in ids
    assert "update-now" not in ids and "update-first-when-exploited" not in ids
    assert "if-you-run-it-yourself" not in ids


@pytest.mark.parametrize(
    ("event", "fragment"),
    [
        (88, "AI Agents Zip From"),
        (69, "Medical-Imaging Software"),
        (98, "Navigating"),
        (110, "Google Project Zero Slashes"),
        (75, "God Mode"),
        (137, "Widespread PHP"),
    ],
)
def test_a_headline_fragment_is_never_a_product(conn, event, fragment):
    event_id = one(conn, event)
    _, _, steps, products = shown(conn, event_id)
    assert not any(fragment.casefold() in p.casefold() for p in products)
    assert fragment.casefold() not in text_of(steps).casefold()


@pytest.mark.parametrize("event", [17, 60, 418, 140])
def test_steps_for_an_unexploited_flaw_never_say_attackers_use_it(conn, event):
    row, _, steps, _ = shown(conn, one(conn, event))
    assert not ATTACKERS_USING.search(text_of(steps))
    assert not ATTACKERS_USING.search(row["reason"])


@pytest.mark.parametrize("event", [32, 77])  # 47 was blocked before release: round 3
def test_tampered_software_gets_remove_and_check_not_update(conn, event):
    row, playbook, steps, products = shown(conn, ingest(conn, event)[-1])
    assert playbook == "tampered-software"
    assert steps[0]["id"] == "remove-it"
    assert row["reason"] == verdict.REASONS["tampered"]
    assert "Windows" not in products  # #32: Windows is where the utilities run


@pytest.mark.parametrize("event", [98, 110, 35])
def test_commentary_policy_and_round_ups_get_no_verdict_and_no_steps(conn, event):
    event_id = one(conn, event)
    assert storage.verdict_of(conn, event_id) is None
    assert storage.guidance_of(conn, event_id) is None


def test_75_flaws_in_unnamed_systems_name_no_product_and_claim_nothing(conn):
    row, _, steps, products = shown(conn, one(conn, 75))
    assert products == []
    # Since round 3, what might happen in systems no source names is research: no verdict.
    assert row is None or not ATTACKERS_USING.search(row["reason"])
    assert "affected software" not in text_of(steps)


# --- understatements ------------------------------------------------------------------------------


def test_57_an_exploited_flaw_found_in_a_breach_is_judged_as_a_flaw(conn):
    row, playbook, _, _ = shown(conn, ingest(conn, 57)[0])
    assert row["level"] == "worth_checking"
    assert row["reason"] == verdict.REASONS["exploited_workplace"]
    assert playbook == "workplace-software"


def test_49_a_product_hit_by_a_flaw_is_a_flaw_not_an_attack(conn):
    event_id = one(conn, 49)
    assert storage.get_event(conn, event_id).event_type in {"vulnerability", "patch_release"}
    row, playbook, _, _ = shown(conn, event_id)
    assert row["level"] == "worth_checking"
    assert playbook == "workplace-software"


def test_no_step_reads_your_the_company():
    for playbook_id, playbook in guidance.playbooks().items():
        for step in playbook.steps:
            for text in (step.title, step.detail, step.why):
                assert "your the" not in guidance.fill(text, None, None), (playbook_id, step.id)


# --- grouping and names ------------------------------------------------------------------------


def test_134_a_chromium_flaw_is_not_merged_into_an_outlook_event(conn):
    ids = ingest(conn, 134)
    by_headline = dict(zip([r.headline[:20] for r in records(134)], ids, strict=True))
    chromium = by_headline["Google Chromium Use-"]
    outlook = by_headline["Microsoft Office Out"]
    assert chromium != outlook
    names = [v.name for v in storage.get_event(conn, outlook).roles.vendors]
    assert "Google" not in names


def test_172_a_research_report_naming_many_flaws_joins_no_flaw_by_cve(conn):
    assert len(set(ingest(conn, 172))) == 2


def test_478_and_408_with_the_same_flaws_are_one_incident(conn):
    assert len(set(ingest(conn, 408, 478))) == 1


@pytest.mark.parametrize(
    ("event", "name"),
    [
        (15, "Drupal Core"),
        (396, "Optimizely Web Experimentation"),
        (130, "Danfoss AK-SM 800A Series"),
    ],
)
def test_a_structured_product_is_named_with_its_maker(conn, event, name):
    event_id = ingest(conn, event)[0]
    assert storage.get_event(conn, event_id).affected_organization == name


def test_26_a_breach_through_a_github_account_is_not_about_github(conn):
    event_id = one(conn, 26)
    assert "GitHub" not in [p.name for p in storage.get_event(conn, event_id).roles.products]


# --- data and country ---------------------------------------------------------------------------


def test_129_names_the_data_the_source_names_and_gives_no_us_only_steps(conn):
    row, _, steps, _ = shown(conn, one(conn, 129))
    assert "passport" in row["reason"]
    assert "health" not in row["reason"]
    text = text_of(steps)
    for us_only in ("AnnualCreditReport", "IdentityTheft.gov", "credit bureaus", "freez"):
        assert us_only not in text


def test_us_only_steps_show_for_a_us_organisation(conn):
    event_id = store(
        conn,
        record(
            "bleepingcomputer",
            "Acme Bank breach exposed customers' Social Security numbers",
            "Acme Bank says hackers stole customers' Social Security numbers.",
        ),
    )
    conn.execute("update events set organization_key = null where id = %s", (event_id,))
    g = storage.guidance_of(conn, event_id)
    # Social Security numbers exist only in the US: their steps follow them.
    assert "freeze-credit" in g["step_ids"]
