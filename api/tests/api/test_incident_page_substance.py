"""HTTP API seam: what the incident page adds (docs/api-incident-substance.md): source advice
with where it came from, general guidance, impact, the organisation's other incidents, related
incidents and the organisation's country. Works with no Anthropic key.

Stories are synthetic (example.com) imitating publishers' wording; organisation names from the
catalog (SAP, Windows) are used only so the catalog's fields can be checked.
"""

from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient

from compromised.api import create_app
from compromised.pipeline import guidance
from tests.pipeline.test_incident_substance import record, store

NOW = datetime(2026, 12, 2, 9, 0, tzinfo=UTC)


@pytest.fixture
def api(conn, database_url, monkeypatch):
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    with TestClient(create_app(database_url=database_url, clock=lambda: NOW)) as client:
        yield client


def page(api, event_id) -> dict:
    response = api.get(f"/v1/events/{event_id}")
    assert response.status_code == 200, response.text
    return response.json()


def test_an_attack_with_only_general_guidance(api, conn):
    earlier = store(
        conn,
        record(
            "securityweek",
            "SAP confirms data breach after hackers stole customer email addresses",
            "SAP said hackers stole customers' email addresses.",
            hours=-200,
        ),
    )
    event_id = store(
        conn,
        record(
            "therecord",
            "SAP confirms cyberattack",
            "SAP said it detected suspicious activity in its IT environment.",
        ),
    )
    body = page(api, event_id)

    assert body["source_advice"] is None
    g = body["guidance"]
    assert {k: g[k] for k in ("kind", "ai_assisted", "reviewed", "reviewer", "model")} == {
        "kind": "general",
        "ai_assisted": False,
        "reviewed": False,
        "reviewer": None,
        "model": None,
    }
    assert g["caution"] == guidance.caution(ai_assisted=False, reviewed=False)
    assert g["playbook"] == {
        "id": "company-attacked",
        "title": "A company you may use was attacked",
    }
    assert 2 <= len(g["steps"]) <= 6
    assert g["steps"][0]["title"] == "Watch for what SAP says"  # a business: no account to check
    assert g["steps"][0]["kind"] == "note"  # watching for a notice is not something to tick
    assert set(g["steps"][0]) == {
        "id",
        "kind",
        "title",
        "detail",
        "why",
        "effort",
        "source_url",
        "source_name",
        "done_by",
    }
    assert g["generated_at"].endswith("Z")

    assert body["impact"] == {
        "data_types": [],
        "audience": {
            "value": "unknown",
            "label": "Not stated",
            "evidence": None,
            "record_id": None,
            "publisher": None,
        },
        "customer_data": {
            "value": "not_stated",
            "label": "Not stated",
            "evidence": None,
            "record_id": None,
            "publisher": None,
        },
    }
    history = body["organisation_history"]
    assert history["organisation"] == {"name": "SAP", "key": "sap"}
    assert history["count"] == 1
    assert [i["id"] for i in history["recent"]] == [earlier]
    assert history["recent"][0]["event_type_label"] == "Breach"
    assert body["organisation_country"] == {"code": "DE", "name": "Germany"}
    assert (body["my_reactions"], body["progress"]) == (None, None)
    # Nothing is said about what was involved: not enough known, by the rules.
    assert body["verdict"]["level"] == "not_enough_known"
    assert body["verdict"]["basis"] == []


def test_impact_names_its_evidence_and_publisher(api, conn):
    event_id = store(
        conn,
        record(
            "bleepingcomputer",
            "Acme Retail confirms data breach after hackers stole customer records",
            "Acme Retail says hackers stole customers' names, email addresses and phone numbers.",
        ),
    )
    body = page(api, event_id)
    record_id = body["sources"][0]["record_id"]
    emails = next(d for d in body["impact"]["data_types"] if d["id"] == "email_addresses")
    assert emails == {
        "id": "email_addresses",
        "label": "Email addresses",
        "evidence": "Acme Retail says hackers stole customers' names, email addresses and phone"
        " numbers.",
        "record_id": record_id,
        "publisher": "BleepingComputer",
    }
    assert body["impact"]["audience"]["value"] == "customers"
    assert body["impact"]["customer_data"]["value"] == "yes"
    assert body["guidance"]["playbook"]["id"] == "personal-data"


def test_source_advice_comes_first_and_guidance_is_additional(api, conn):
    kev = record(
        "cisa-kev",
        "Microsoft Windows Privilege Escalation Vulnerability (CVE-2026-0001) added to CISA's"
        " Known Exploited Vulnerabilities catalog",
        "Microsoft Windows contains a privilege escalation vulnerability.",
        cve="CVE-2026-0001",
        vendor="Microsoft",
        product="Windows",
        required_action="Apply mitigations per vendor instructions or discontinue use.",
        exploited=True,
    )
    event_id = store(conn, kev)
    related_id = store(
        conn,
        record(
            "cisa-kev",
            "Microsoft Windows Kernel Vulnerability (CVE-2026-0002) added to CISA's Known"
            " Exploited Vulnerabilities catalog",
            "Microsoft Windows contains a kernel vulnerability.",
            hours=-400,
            cve="CVE-2026-0002",
            vendor="Microsoft",
            product="Windows",
            required_action="Apply mitigations per vendor instructions.",
            exploited=True,
        ),
    )
    body = page(api, event_id)
    assert body["source_advice"] == {
        "text": "Apply mitigations per vendor instructions or discontinue use.",
        "plain": (
            "Install the latest Windows update from Microsoft, or follow its advice if there is"
            " no update yet. If neither exists, stop using it until there is."
        ),
        "publisher": body["sources"][0]["publisher"],
        "record_id": body["sources"][0]["record_id"],
        "url": body["sources"][0]["url"],
    }
    assert body["action_line"] == body["source_advice"]["text"]
    assert body["guidance"]["playbook"]["id"] == "software-update"
    assert body["guidance"]["steps"][0]["title"] == "Update Windows now"
    assert body["impact"]["audience"]["value"] == "product_users"
    assert body["organisation_country"] == {"code": "US", "name": "United States"}
    if related_id != event_id:  # the two flaws may share CISA's same-day batch
        [related] = body["related"]
        assert related["id"] == related_id
        assert related["shared"] == {"kind": "product", "value": "Windows"}


def test_a_non_incident_has_neither_guidance_nor_impact_nor_history(api, conn):
    event_id = store(
        conn,
        record(
            "thehackernews",
            "Acme Labs unveils new password manager with passkey support",
            "Acme Labs announced a new product.",
        ),
    )
    body = page(api, event_id)
    assert body["is_incident"] is False
    assert (body["guidance"], body["source_advice"], body["organisation_history"]) == (
        None,
        None,
        None,
    )
    assert body["impact"]["data_types"] == []
    assert body["related"] == []
    assert body["organisation_country"] is None


def test_an_ai_tailoring_shows_only_while_it_matches_the_rules_choice(api, conn):
    event_id = store(
        conn,
        record(
            "therecord",
            "SAP confirms cyberattack",
            "SAP said it detected suspicious activity in its IT environment.",
        ),
    )
    row = conn.execute(
        "select step_ids, fingerprint from event_guidance where event_id = %s", (event_id,)
    ).fetchone()
    chosen = [row[0][1], row[0][0]]
    conn.execute(
        "update event_guidance set ai_step_ids = %s, ai_organisation = 'SAP SE',"
        " ai_model = 'claude-haiku-5-5', ai_at = %s, ai_fingerprint = %s where event_id = %s",
        (chosen, NOW, row[1], event_id),
    )
    g = page(api, event_id)["guidance"]
    assert g["ai_assisted"] is True
    assert g["caution"].startswith("AI-assisted general advice")
    assert [s["id"] for s in g["steps"]] == chosen
    assert g["model"] == "claude-haiku-5-5"
    assert g["generated_at"] == "2026-12-02T09:00:00Z"

    conn.execute(
        "update event_guidance set ai_fingerprint = 'stale' where event_id = %s", (event_id,)
    )
    g = page(api, event_id)["guidance"]
    assert g["ai_assisted"] is False and g["model"] is None
    assert [s["id"] for s in g["steps"]] == row[0]
