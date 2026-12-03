"""Pipeline and API seams: the final audit of 2026-12-03, replayed from stored records
(tests/fixtures/real/audit-final-2026-12-03.json, keyed by event id on the rebuilt preview copy).
"""

import json
import re
from datetime import datetime
from functools import cache
from pathlib import Path

import pytest

from compromised import catalog, sources, storage
from compromised.api_text import tidy_excerpt
from compromised.pipeline import claims, deduplicator, guidance, scope
from compromised.records import SourceRecord

FIXTURE = Path(__file__).parents[1] / "fixtures" / "real" / "audit-final-2026-12-03.json"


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


def ingest(conn, *events: int) -> int:
    for source in sources.REGISTRY:
        storage.upsert_source(conn, source)
    event_id = None
    for event in events:
        for r in records(event):
            event_id = deduplicator.assign(conn, r).event_id
            scope.refresh_event(conn, event_id)
    return event_id


def view(conn, event_id):
    v = storage.verdict_of(conn, event_id)
    g = storage.guidance_of(conn, event_id)
    steps = (
        guidance.render(g["playbook"], g["step_ids"], g["organisation"], g["product"]) if g else []
    )
    return storage.get_event(conn, event_id), v, steps


@pytest.mark.parametrize("event", [415, 414, 400])
def test_an_exploited_flaw_has_one_update_step_with_its_urgency(conn, event):
    _, _, steps = view(conn, ingest(conn, event))
    ids = [s["id"] for s in steps]
    assert "update-first-when-exploited" not in ids
    updates = [s for s in steps if s["title"].startswith("Update ")]
    assert len(updates) == 1
    assert updates[0]["title"].endswith(" now")
    assert "before any other update" in updates[0]["detail"]


def test_483_chromium_is_named_as_the_browser_people_use(conn):
    e, _, steps = view(conn, ingest(conn, 483))
    assert steps[0]["title"].startswith("Update Google Chrome")
    assert "Edge" in steps[0]["title"]
    assert e.action_plain.startswith("Update Google Chrome, Microsoft Edge")


def test_134_lists_only_its_own_flaws_after_the_chromium_entry_left(conn):
    e, _, _ = view(conn, ingest(conn, 134))
    assert "CVE-2026-125350" not in e.cves
    assert "CVE-2026-124194" in e.cves


def test_34_an_unpatched_flaw_says_so_in_its_reason(conn):
    _, v, _ = view(conn, ingest(conn, 34))
    assert "no fix" in v["reason"]
    assert "check for updates" not in v["reason"]


def test_49_the_exploited_flag_matches_the_reason(conn):
    e, v, _ = view(conn, ingest(conn, 49))
    assert ("already using" in v["reason"]) == exploited_flag(conn, e.id)


def exploited_flag(conn, event_id) -> bool:
    return conn.execute("select exploited from events where id = %s", (event_id,)).fetchone()[0]


def test_168_a_publishers_call_to_action_is_not_part_of_the_summary(conn):
    e, _, steps = view(conn, ingest(conn, 168))
    assert tidy_excerpt(e.sources[0].excerpt) == (
        "Eight compromised eMudhra intermediate CA private keys risk unauthorized TLS signing"
        " and MitM interception."
    )
    assert not any("If you have an account" in s["detail"] for s in steps)


@pytest.mark.parametrize(
    ("excerpt", "tidy"),
    [
        (
            (
                "The WordPress plugins team removed six plugins. The WordPress plugins team has"
                " proactively…"
            ),
            "The WordPress plugins team removed six plugins.",
        ),
        ('It has been tracked as 4HTTP2SHELL. "I…', "It has been tracked as 4HTTP2SHELL."),
        ("One sentence with no cut.", "One sentence with no cut."),
        ("Read our analysis and containment guide.", ""),
        ("A flaw was found. Learn more in our report.", "A flaw was found."),
    ],
)
def test_an_excerpt_shown_as_a_summary_ends_at_a_sentence_and_has_no_call_to_action(excerpt, tidy):
    assert tidy_excerpt(excerpt) == tidy


def test_194_a_sentence_fragment_is_not_a_claimed_name(conn):
    assert claims.is_placeholder("Dirjen Imigrasi Hendarsam Marantoko membantah")
    assert not claims.is_placeholder("Kopron S.p.A.")
    assert not claims.is_placeholder("Thomas More University of Applied Sciences")
    assert not claims.is_placeholder("netprevencion.app")
    event_id = ingest(conn, 194)
    assert not storage.get_event(conn, event_id).is_incident


def test_webkit_is_not_an_everyday_app_in_the_picker():
    entry = catalog.load().by_key("webkit")
    assert entry.people_use  # its flaws still reach iPhone and Mac users
    assert entry.everyday is False


def test_every_plain_sentence_ends_at_a_sentence_end(conn):
    for event in (400, 415, 414, 483):
        e, _, _ = view(conn, ingest(conn, event))
        for text in (e.plain_summary, e.action_plain):
            assert text is None or re.search(r"[.!?]$", text)


def test_a_choice_stored_before_the_steps_changed_still_leads_with_the_update():
    # Stored by the code before 2026-12-03 for an exploited Windows flaw, read with today's files.
    stored = ["update-now", "update-first-when-exploited", "turn-on-automatic-updates"]
    steps = guidance.render("software-update", stored, "Microsoft", "Windows")
    assert [s["id"] for s in steps] == ["update-now-first", "turn-on-automatic-updates"]
    assert steps[0]["title"] == "Update Windows now"
