"""HTTP API seam: tickable steps with remembered progress, the display name, share links, and
the setting that keeps unreviewed playbooks out of production (docs/api-incident-substance.md,
sections 3, 10 and 11).

Stories are synthetic (example.com); SAP is a catalog name used so a service can match. Every
address is a fake one at example.com.
"""

import pytest
from fastapi.testclient import TestClient

from compromised.api import create_app
from tests.api.accounts import UNLIMITED, WEB_TOKEN, sign_in
from tests.pipeline.test_incident_substance import record, store

READER = "ticker@example.com"


@pytest.fixture
def sap(conn):
    return store(
        conn,
        record(
            "therecord",
            "SAP confirms cyberattack",
            "SAP said it detected suspicious activity in its IT environment.",
        ),
    )


def steps_of(api, event_id, browser=None):
    headers = browser.headers(csrf=False) if browser else {}
    return api.get(f"/v1/events/{event_id}", headers=headers).json()


def tick(api, event_id, step_id, browser, done=True):
    method = api.put if done else api.delete
    return method(f"/v1/events/{event_id}/steps/{step_id}", headers=browser.headers())


# --- step progress ---------------------------------------------------------------------------------


def test_a_reader_ticks_steps_and_the_page_remembers(api, mail_dir, sap):
    reader = sign_in(api, mail_dir, READER)
    shown = [s["id"] for s in steps_of(api, sap)["guidance"]["steps"]]

    first = tick(api, sap, shown[0], reader)
    assert first.status_code == 200 and first.headers["cache-control"] == "no-store"
    assert first.json() == {
        "done": [shown[0]],
        "done_count": 1,
        "total": len(shown),
        "handled": False,
    }
    assert tick(api, sap, shown[0], reader).json()["done_count"] == 1  # ticking twice is one

    page = steps_of(api, sap, reader)
    assert page["progress"]["done"] == [shown[0]]
    assert page["guidance"]["steps"][0]["done_by"] == 1
    # Signed out: no progress, but the count is public.
    signed_out = steps_of(api, sap)
    assert signed_out["progress"] is None
    assert signed_out["guidance"]["steps"][0]["done_by"] == 1

    for step_id in shown[1:]:
        tick(api, sap, step_id, reader)
    assert steps_of(api, sap, reader)["progress"]["handled"] is True

    undone = tick(api, sap, shown[0], reader, done=False).json()
    assert (undone["done_count"], undone["handled"]) == (len(shown) - 1, False)


def test_only_a_step_of_the_incidents_playbook_can_be_ticked(api, mail_dir, sap):
    reader = sign_in(api, mail_dir, READER)
    assert tick(api, sap, "send-us-money", reader).status_code == 404
    assert tick(api, 999999, "watch-for-organisations-word", reader).status_code == 404
    forged = api.put(
        f"/v1/events/{sap}/steps/watch-for-organisations-word", headers=reader.headers(csrf=False)
    )
    assert forged.status_code == 403
    assert api.put(f"/v1/events/{sap}/steps/watch-for-organisations-word").status_code == 401


def test_progress_survives_regenerated_guidance(api, conn, mail_dir, sap):
    reader = sign_in(api, mail_dir, READER)
    tick(api, sap, "watch-for-scam-messages", reader)
    conn.execute(
        "update event_guidance set fingerprint = 'regenerated', generated_at = now()"
        " where event_id = %s",
        (sap,),
    )
    assert "watch-for-scam-messages" in steps_of(api, sap, reader)["progress"]["done"]


def test_the_account_summarises_progress_per_service(api, mail_dir, sap):
    reader = sign_in(api, mail_dir, READER)
    api.post("/v1/account/services", json={"key": "sap"}, headers=reader.headers())
    api.post("/v1/account/services", json={"name": "Corner Bakery"}, headers=reader.headers())
    total = len(steps_of(api, sap)["guidance"]["steps"])
    tick(api, sap, "watch-for-organisations-word", reader)

    response = api.get("/v1/account/progress", headers=reader.headers())
    assert response.headers["cache-control"] == "no-store"
    sap_row, bakery = response.json()["services"]
    assert sap_row["name"] == "SAP"
    assert sap_row["incidents"] == [
        {
            "id": sap,
            "headline": "SAP confirms cyberattack",
            "done_count": 1,
            "total": total,
            "handled": False,
        }
    ]
    assert (sap_row["started"], sap_row["handled"]) == (1, 0)
    assert (bakery["incidents"], bakery["started"]) == ([], 0)


def test_progress_is_in_the_export_and_goes_with_the_account(api, conn, mail_dir, sap):
    reader = sign_in(api, mail_dir, READER)
    tick(api, sap, "watch-for-organisations-word", reader)
    export = api.get("/v1/account/export", headers=reader.headers()).json()
    [done] = export["steps_done"]
    assert (done["event_id"], done["step_id"]) == (sap, "watch-for-organisations-word")

    assert api.delete("/v1/account", headers=reader.headers()).status_code == 204
    assert conn.execute("select count(*) from step_progress").fetchone()[0] == 0


# --- unreviewed playbooks ------------------------------------------------------------------------


def test_unreviewed_playbooks_are_not_served_in_production_by_default(
    conn, database_url, mail_dir, clock, sap, monkeypatch
):
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("WEB_ORIGINS", "https://compromised.example")
    monkeypatch.delenv("MAIL_PROVIDER", raising=False)  # the sink is refused in production
    monkeypatch.delenv("SERVE_UNREVIEWED_GUIDANCE", raising=False)
    app = create_app(database_url=database_url, clock=clock, budgets=UNLIMITED)
    with TestClient(app, headers={"x-compromised-web": WEB_TOKEN}) as production:
        page = production.get(f"/v1/events/{sap}").json()
    assert page["guidance"] is None
    assert page["verdict"]["level"] == "not_enough_known"  # the verdict is unaffected

    monkeypatch.setenv("SERVE_UNREVIEWED_GUIDANCE", "true")
    app = create_app(database_url=database_url, clock=clock, budgets=UNLIMITED)
    with TestClient(app, headers={"x-compromised-web": WEB_TOKEN}) as opted_in:
        assert opted_in.get(f"/v1/events/{sap}").json()["guidance"]["reviewed"] is False


def test_development_serves_unreviewed_playbooks_marked_as_drafts(api, sap):
    guidance = steps_of(api, sap)["guidance"]
    assert guidance["reviewed"] is False
    assert "drafts" in guidance["caution"]


# --- display name and share links --------------------------------------------------------------


def set_name(api, browser, name):
    return api.put(
        "/v1/account/display-name", json={"display_name": name}, headers=browser.headers()
    )


def test_a_reader_sets_and_removes_a_display_name(api, mail_dir):
    reader = sign_in(api, mail_dir, READER)
    assert api.get("/v1/account", headers=reader.headers()).json()["display_name"] is None
    answer = set_name(api, reader, "  Niko   T.  ")
    assert answer.json() == {"display_name": "Niko T."}
    assert api.get("/v1/account", headers=reader.headers()).json()["display_name"] == "Niko T."
    assert (
        api.get("/v1/account/export", headers=reader.headers()).json()["display_name"] == "Niko T."
    )
    assert set_name(api, reader, None).json() == {"display_name": None}


@pytest.mark.parametrize(
    "name",
    [
        "ticker@example.com",
        "see https://example.com",
        "www.example.com",
        "x" * 41,
        "<b>Niko</b>",
        "Call 0123456789",
        "under_score",
        42,
    ],
)
def test_a_display_name_is_short_plain_text_and_never_an_address(api, mail_dir, name):
    reader = sign_in(api, mail_dir, READER)
    refused = set_name(api, reader, name)
    assert refused.status_code == 422
    assert "example.com" not in refused.text


def share(api, browser, event_id, **body):
    return api.post("/v1/shares", json={"event_id": event_id, **body}, headers=browser.headers())


def test_a_share_link_shows_the_sharers_name_and_nothing_personal(api, conn, mail_dir, sap):
    reader = sign_in(api, mail_dir, READER)
    set_name(api, reader, "Niko")
    made = share(api, reader, sap)
    assert made.status_code == 201
    body = made.json()
    assert body["shared_by"] == "Niko"
    assert body["path"] == f"/s/{body['token']}"
    assert len(body["token"]) == 22 and READER not in body["path"]
    # Only the token's hash is stored.
    assert (
        conn.execute(
            "select count(*) from shares where token_hash = %s", (body["token"],)
        ).fetchone()[0]
        == 0
    )

    opened = api.get(f"/v1/shares/{body['token']}")
    assert opened.status_code == 200
    assert opened.headers["cache-control"] == "public, max-age=60"
    page = opened.json()
    assert set(page) == {"shared_by", "expires_at", "incident", "verdict", "guidance", "sources"}
    assert page["shared_by"] == "Niko"
    assert page["incident"]["headline"] == "SAP confirms cyberattack"
    assert page["incident"]["date_kind"] == "reported"
    assert page["verdict"]["level"] == "not_enough_known"
    assert page["guidance"]["steps"]
    assert page["sources"][0]["publisher"] == "The Record"
    assert READER not in opened.text

    # A changed name changes the link; an anonymous share never names anyone.
    set_name(api, reader, "N. T.")
    assert api.get(f"/v1/shares/{body['token']}").json()["shared_by"] == "N. T."
    anonymous = share(api, reader, sap, anonymous=True).json()
    assert anonymous["shared_by"] is None
    assert api.get(f"/v1/shares/{anonymous['token']}").json()["shared_by"] is None


def test_a_share_expires_and_unknown_links_are_not_found(api, mail_dir, sap, clock):
    reader = sign_in(api, mail_dir, READER)
    token = share(api, reader, sap, days=1).json()["token"]
    assert api.get(f"/v1/shares/{token}").status_code == 200
    clock.advance(days=1, seconds=1)
    assert api.get(f"/v1/shares/{token}").status_code == 404
    assert api.get("/v1/shares/" + "A" * 22).status_code == 404
    assert api.get("/v1/shares/not-a-token").status_code == 404


def test_sharing_needs_a_session_and_a_real_incident(api, mail_dir, sap):
    assert api.post("/v1/shares", json={"event_id": sap}).status_code == 401
    reader = sign_in(api, mail_dir, READER)
    assert share(api, reader, 999999).status_code == 404
    assert share(api, reader, sap, days=366).status_code == 422
    assert share(api, reader, sap, email="x@example.com").status_code == 422


def test_shares_are_in_the_export_and_go_with_the_account(api, conn, mail_dir, sap):
    reader = sign_in(api, mail_dir, READER)
    token = share(api, reader, sap).json()["token"]
    [listed] = api.get("/v1/account/export", headers=reader.headers()).json()["shares"]
    assert (listed["event_id"], listed["anonymous"]) == (sap, False)
    assert "token" not in listed and token not in str(listed)

    api.delete("/v1/account", headers=reader.headers())
    assert conn.execute("select count(*) from shares").fetchone()[0] == 0
    assert api.get(f"/v1/shares/{token}").status_code == 404
