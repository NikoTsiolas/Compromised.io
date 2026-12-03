"""Pipeline seam: the gaps left after the 2026-12-02 audit corrections.

- A company confirming, disclosing or notifying about its own breach is the victim, also when its
  name ends in "Group" ("Flight Centre Travel Group").
- A hacked password manager's users change their master password (#8, pCloud Pass); a flaw in a
  service its maker runs for people (#44 Hex.pm, #63 GL.iNet Cloud) asks nothing of readers but
  what the sources say.
- Every step says whether it is something to do or a note (``kind``).
"""

import pytest

from compromised import storage
from compromised.pipeline import guidance
from tests.pipeline.test_audit_substance import ingest, shown
from tests.pipeline.test_incident_substance import record, store


@pytest.mark.parametrize(
    "headline",
    [
        "Acme Travel Group confirms data breach",
        "Acme Travel Group discloses data breach affecting customers",
        "Acme Travel Group notifies customers of data breach",
        "Acme Holdings Group says it suffered a cyberattack",
    ],
)
def test_a_company_reporting_its_own_breach_is_the_victim(conn, headline):
    event_id = store(conn, record("bleepingcomputer", headline, ""))
    roles = storage.get_event(conn, event_id).roles
    assert [v.name for v in roles.victims] in (["Acme Travel Group"], ["Acme Holdings Group"])
    assert roles.reporters == ()


def test_a_threat_group_is_still_never_a_victim(conn):
    event_id = store(conn, record("bleepingcomputer", "Lazarus Group confirms nothing", ""))
    assert storage.get_event(conn, event_id).roles.victims == ()


def test_8_a_hacked_password_manager_asks_users_to_change_the_master_password(conn):
    row, _, steps, _ = shown(conn, ingest(conn, 8)[0])
    ids = [s["id"] for s in steps]
    assert "change-master-password" in ids
    assert "pCloud" in next(s for s in steps if s["id"] == "change-master-password")["title"]
    assert "password" not in row["reason"] or "taken" not in row["reason"]


@pytest.mark.parametrize("event", [44, 63])
def test_a_flaw_in_a_hosted_service_asks_readers_only_what_sources_say(conn, event):
    row, playbook, steps, _ = shown(conn, ingest(conn, event)[0])
    assert playbook == "hosted-service"
    assert row["level"] == "worth_checking"
    assert "update" not in row["reason"].lower()
    assert not any(s["id"] in {"update-now", "if-you-run-it-yourself"} for s in steps)


def test_every_step_says_whether_it_is_an_action_or_a_note():
    for playbook in guidance.playbooks().values():
        for step in playbook.steps:
            assert step.kind in {"action", "note"}, (playbook.id, step.id)
    rendered = guidance.render("internal-only", ["nothing-needed-now"], "Acme", None)
    assert rendered[0]["kind"] == "note"


def test_478_and_408_stay_one_incident_after_a_regroup(conn):
    from compromised import regroup

    ids = ingest(conn, 408, 478)
    assert len(set(ids)) == 1
    regroup.regroup(conn)
    assert len({storage.record_event(conn, r) for r in _last_records(conn, 2)}) == 1


def test_137_and_166_naming_the_same_flaws_a_week_apart_are_one_incident(conn):
    assert len(set(ingest(conn, 137, 166))) == 1


def _last_records(conn, n):
    rows = conn.execute("select id from source_records order by id desc limit %s", (n,)).fetchall()
    return [r[0] for r in rows]
