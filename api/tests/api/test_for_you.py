"""HTTP API seam: the "for you" feed says why each incident is there (``because``), signed in
and signed out (docs/api-incident-substance.md). The signed-out feed stores and caches nothing.

Stories are synthetic (example.com); catalog names (SAP, Windows, Microsoft) are used so the
catalog's matching can be checked. Every address is a fake one at example.com.
"""

import pytest

from tests.api.accounts import sign_in
from tests.pipeline.test_incident_substance import record, store

READER = "for-you@example.com"


@pytest.fixture
def stories(conn):
    return {
        "sap": store(
            conn,
            record(
                "therecord",
                "SAP confirms cyberattack",
                "SAP said it detected suspicious activity in its IT environment.",
            ),
        ),
        "windows": store(
            conn,
            record(
                "cisa-kev",
                "Microsoft Windows Privilege Escalation Vulnerability (CVE-2026-0001) added to"
                " CISA's Known Exploited Vulnerabilities catalog",
                "Microsoft Windows contains a privilege escalation vulnerability.",
                hours=-5,
                cve="CVE-2026-0001",
                vendor="Microsoft",
                product="Windows",
                required_action="Apply mitigations per vendor instructions.",
                exploited=True,
            ),
        ),
        "other": store(
            conn,
            record(
                "bleepingcomputer",
                "Globex Bank discloses breach",
                "Globex Bank said hackers breached its systems.",
                hours=-10,
            ),
        ),
    }


def because(events) -> dict[int, list[tuple[str, str]]]:
    return {e["id"]: [(b["name"], b["role"]) for b in e["because"]] for e in events}


def test_the_signed_in_feed_says_which_service_matched_and_how(api, mail_dir, stories):
    reader = sign_in(api, mail_dir, READER)
    for body in ({"key": "sap"}, {"key": "microsoft"}):
        api.post("/v1/account/services", json=body, headers=reader.headers())
    saved = {
        s["key"]: s["id"]
        for s in api.get("/v1/account/services", headers=reader.headers()).json()["services"]
    }

    events = api.get("/v1/account/feed", headers=reader.headers()).json()["events"]

    reasons = because(events)
    assert reasons[stories["sap"]] == [("SAP", "victim")]
    assert reasons[stories["windows"]][0] in {("Microsoft", "product"), ("Microsoft", "vendor")}
    assert stories["other"] not in reasons
    sap = next(e for e in events if e["id"] == stories["sap"])
    assert sap["because"][0]["service_id"] == saved["sap"]


def test_the_signed_out_feed_takes_services_in_the_body_and_keeps_nothing(api, conn, stories):
    response = api.post(
        "/v1/feed/for-services",
        json={"services": [{"key": "sap"}, {"name": "windows 11"}, {"name": "Corner Bakery"}]},
    )
    assert response.status_code == 200, response.text
    assert response.headers["cache-control"] == "no-store"
    reasons = because(response.json()["events"])
    assert reasons == {
        stories["sap"]: [("SAP", "victim")],
        stories["windows"]: [("Windows", "product")],
    }
    assert all(b["service_id"] is None for e in response.json()["events"] for b in e["because"])
    assert conn.execute("select count(*) from account_services").fetchone()[0] == 0
    assert conn.execute("select count(*) from accounts").fetchone()[0] == 0


def test_the_signed_out_feed_pages_like_the_main_list(api, stories):
    body = {"services": [{"key": "sap"}, {"key": "microsoft"}], "limit": 1}
    first = api.post("/v1/feed/for-services", json=body).json()
    second = api.post("/v1/feed/for-services", json={**body, "cursor": first["next_cursor"]}).json()
    assert [e["id"] for e in first["events"] + second["events"]] == [
        stories["sap"],
        stories["windows"],
    ]
    assert second["next_cursor"] is None


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"services": []},
        {"services": [{"key": "sap", "name": "SAP"}]},
        {"services": [{"key": "no-such-catalog-key"}]},
        {"services": [{"name": "x" * 101}]},
        {"services": [{"name": "SAP"}] * 51},
        {"services": [{"name": "SAP"}], "email": "someone@example.com"},
    ],
)
def test_the_signed_out_feed_refuses_anything_else_without_repeating_it(api, body):
    response = api.post("/v1/feed/for-services", json=body)
    assert response.status_code == 422
    assert response.headers["cache-control"] == "no-store"
    assert "someone@example.com" not in response.text and "no-such-catalog-key" not in response.text


def test_software_that_was_only_the_route_into_a_breach_does_not_match(api, conn):
    # A breach "through an employee's GitHub account" names GitHub (a Microsoft product) as a
    # product role; that is the route in, not what was hit, so Microsoft users do not get it.
    breach = store(
        conn,
        record(
            "bleepingcomputer",
            "Acme Pass customer data stolen after employee account breach",
            "Acme Pass said hackers stole customer data.",
        ),
    )
    conn.execute(
        "insert into event_roles (event_id, role, name, organization_key, evidence, position)"
        " values (%s, 'product', 'GitHub', 'github', 'GitHub account', 0),"
        " (%s, 'vendor', 'Microsoft', 'microsoft', 'GitHub', 0)",
        (breach, breach),
    )
    found = api.post("/v1/feed/for-services", json={"services": [{"key": "microsoft"}]}).json()
    assert breach not in {e["id"] for e in found["events"]}
