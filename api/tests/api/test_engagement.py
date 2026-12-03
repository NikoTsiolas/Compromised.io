"""HTTP API seam: page views and likes (docs/api-incident-substance.md).

Views are counted only from the web app's server, de-duplicated per reader in memory, never for
bots, and nothing that identifies a reader is stored or logged. Likes are one per account per
incident, need a session and the forgery token, and are in the export and gone with the account.

Every story is synthetic (example.com) and every address is a fake one at example.com.
"""

import io
import json
import logging

import pytest
from fastapi.testclient import TestClient

from compromised import logs, storage
from compromised.api import create_app
from compromised.pipeline import deduplicator
from compromised.ratelimit import Budgets
from tests.api.accounts import UNLIMITED, WEB_TOKEN, sign_in
from tests.pipeline.test_incident_substance import record, store

BROWSER = "Mozilla/5.0 (Macintosh; Intel Mac OS X 15_0) AppleWebKit/605.1.15 Safari/605.1.15"
READER_IP = "203.0.113.7"
READER = "liker@example.com"


class Ticks:
    def __init__(self):
        self.t = 1000.0

    def __call__(self):
        return self.t


@pytest.fixture
def ticks():
    return Ticks()


@pytest.fixture
def event_id(conn):
    return store(
        conn,
        record(
            "therecord",
            "Acme Logistics confirms cyberattack",
            "Acme Logistics said it detected suspicious activity in its IT environment.",
        ),
    )


@pytest.fixture
def web(conn, database_url, mail_dir, clock, ticks):
    app = create_app(database_url=database_url, clock=clock, budgets=UNLIMITED, monotonic=ticks)
    with TestClient(app, headers={"x-compromised-web": WEB_TOKEN}) as client:
        yield client


def view(web, event_id, *, agent=BROWSER, ip=READER_IP, headers=None):
    return web.post(
        f"/v1/events/{event_id}/view",
        json={"agent": agent},
        headers={"x-compromised-client": ip, **(headers or {})},
    )


# --- views ---------------------------------------------------------------------------------------


def test_a_view_counts_once_per_reader_in_half_an_hour(web, event_id, ticks):
    first = view(web, event_id)
    assert (first.status_code, first.json()) == (202, {"counted": True, "views": 1})
    assert first.headers["cache-control"] == "no-store"
    assert view(web, event_id).json() == {"counted": False, "views": 1}
    assert view(web, event_id, ip="203.0.113.8").json() == {"counted": True, "views": 2}

    ticks.t += 30 * 60
    assert view(web, event_id).json() == {"counted": True, "views": 3}

    page = web.get(f"/v1/events/{event_id}").json()
    assert page["views"] == 3
    [listed] = [e for e in web.get("/v1/events?limit=100").json()["events"] if e["id"] == event_id]
    assert listed["views"] == 3


@pytest.mark.parametrize(
    "agent",
    [
        "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)",
        "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
        "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
        "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)",
        "WhatsApp/2.23.20.0",
        "Twitterbot/1.0",
        "Mozilla/5.0 (X11; Linux x86_64) HeadlessChrome/120.0 Safari/537.36",
        "curl/8.4.0",
        "",
        None,
    ],
)
def test_bots_and_link_previews_are_not_counted(web, event_id, agent):
    assert view(web, event_id, agent=agent).json() == {"counted": False, "views": 0}


def test_only_the_web_server_counts_views(conn, database_url, mail_dir, clock, event_id):
    app = create_app(database_url=database_url, clock=clock, budgets=UNLIMITED)
    with TestClient(app) as stranger:
        refused = stranger.post(f"/v1/events/{event_id}/view", json={"agent": BROWSER})
    assert refused.status_code == 403
    assert storage.view_count(conn, event_id) == 0


def test_a_view_of_an_unknown_or_regrouped_incident(web, conn, event_id):
    assert view(web, 999_999).status_code == 404
    other = store(conn, record("bleepingcomputer", "Globex Bank discloses breach", hours=1))
    [moved] = [r.record_id for r in storage.event_records(conn, other)]
    deduplicator.move_record(conn, moved, event_id)  # regrouped: ``other`` now redirects
    assert view(web, other).json() == {"counted": True, "views": 1}
    assert storage.view_count(conn, event_id) == 1


def test_a_view_body_may_carry_nothing_else(web, event_id):
    refused = web.post(
        f"/v1/events/{event_id}/view", json={"agent": BROWSER, "email": "x@example.com"}
    )
    assert refused.status_code == 422
    assert "example.com" not in refused.text


def test_nothing_that_identifies_a_reader_is_stored_or_logged(
    conn, database_url, mail_dir, clock, ticks, event_id, monkeypatch
):
    monkeypatch.setenv("WEB_SERVER_TOKEN", WEB_TOKEN)
    stream = io.StringIO()
    root = logging.getLogger()
    saved = (root.handlers[:], root.level)
    logs.configure(stream=stream)
    try:
        app = create_app(database_url=database_url, clock=clock, budgets=UNLIMITED, monotonic=ticks)
        with TestClient(app, headers={"x-compromised-web": WEB_TOKEN}) as web:
            view(web, event_id, agent=BROWSER + " Marker-7731")
    finally:
        root.handlers[:], _ = saved
        root.setLevel(saved[1])
    assert "Marker-7731" not in stream.getvalue() and READER_IP not in stream.getvalue()
    # The only engagement column is the count; no table holds an address or an agent. "ip" as a
    # word of the column name, so a team's ``recipient_id`` (email-and-teams) is not a match.
    columns = conn.execute(
        "select table_name, column_name from information_schema.columns"
        " where table_schema = 'public' and (column_name ~* '(^|_)ip(_|$)'"
        " or column_name ilike '%%agent%%' or column_name ilike '%%viewer%%')"
    ).fetchall()
    assert columns == []
    dump = json.dumps(conn.execute("select row_to_json(e) from events e").fetchall())
    assert READER_IP not in dump and "Marker-7731" not in dump


def test_views_are_rate_limited_per_reader(conn, database_url, mail_dir, clock, ticks, event_id):
    budgets = Budgets(per_minute=1000, web_per_minute=1000, engagement_per_minute=3)
    app = create_app(database_url=database_url, clock=clock, budgets=budgets, monotonic=ticks)
    with TestClient(app, headers={"x-compromised-web": WEB_TOKEN}) as web:
        answers = [view(web, event_id).status_code for _ in range(4)]
        other = view(web, event_id, ip="203.0.113.99").status_code
    assert answers == [202, 202, 202, 429]
    assert other == 202


# --- reactions -----------------------------------------------------------------------------------


def react(web, event_id, kind, browser, on=True):
    method = web.put if on else web.delete
    return method(f"/v1/events/{event_id}/reactions/{kind}", headers=browser.headers())


def test_the_reaction_kinds_are_a_fixed_public_list(web):
    response = web.get("/v1/reactions")
    assert response.headers["cache-control"] == "public, max-age=3600"
    kinds = [r["kind"] for r in response.json()["reactions"]]
    assert kinds[:2] == ["useful", "not_useful"]
    assert len(kinds) == 6
    assert all(r["emoji"] and r["label"] for r in response.json()["reactions"])


def test_a_signed_in_reader_reacts_once_per_kind_and_can_take_it_back(web, mail_dir, event_id):
    reader = sign_in(web, mail_dir, READER)
    first = react(web, event_id, "useful", reader)
    again = react(web, event_id, "useful", reader)
    assert first.status_code == 200 and first.headers["cache-control"] == "no-store"
    assert first.json()["reactions"]["useful"] == again.json()["reactions"]["useful"] == 1
    assert again.json()["my_reactions"] == ["useful"]
    react(web, event_id, "angry", reader)

    page = web.get(f"/v1/events/{event_id}", headers=reader.headers(csrf=False))
    assert page.headers["cache-control"] == "no-store"
    assert page.json()["my_reactions"] == ["useful", "angry"]
    assert page.json()["reactions"]["angry"] == 1
    signed_out = web.get(f"/v1/events/{event_id}")
    assert signed_out.json()["my_reactions"] is None
    assert signed_out.json()["reactions"]["useful"] == 1
    assert signed_out.headers["cache-control"] == "public, max-age=60"
    [listed] = [e for e in web.get("/v1/events?limit=100").json()["events"] if e["id"] == event_id]
    assert listed["reactions"]["useful"] == 1

    other = sign_in(web, mail_dir, "second@example.com")
    assert react(web, event_id, "useful", other).json()["reactions"]["useful"] == 2

    gone = react(web, event_id, "useful", reader, on=False)
    twice = react(web, event_id, "useful", reader, on=False)
    assert gone.json() == twice.json()
    assert gone.json()["reactions"]["useful"] == 1
    assert gone.json()["my_reactions"] == ["angry"]


def test_reacting_needs_a_session_the_forgery_token_and_a_known_kind(web, mail_dir, event_id):
    assert web.put(f"/v1/events/{event_id}/reactions/useful").status_code == 401
    reader = sign_in(web, mail_dir, READER)
    forged = web.put(f"/v1/events/{event_id}/reactions/useful", headers=reader.headers(csrf=False))
    assert forged.status_code == 403
    assert react(web, event_id, "love", reader).status_code == 404
    assert react(web, 999999, "useful", reader).status_code == 404
    assert web.get(f"/v1/events/{event_id}").json()["reactions"]["useful"] == 0


def test_a_session_counts_only_from_the_web_server(
    conn, database_url, mail_dir, clock, web, event_id
):
    reader = sign_in(web, mail_dir, READER)
    react(web, event_id, "useful", reader)
    app = create_app(database_url=database_url, clock=clock, budgets=UNLIMITED)
    with TestClient(app) as stranger:
        page = stranger.get(f"/v1/events/{event_id}", headers=reader.headers()).json()
        refused = stranger.put(f"/v1/events/{event_id}/reactions/useful", headers=reader.headers())
    assert page["my_reactions"] is None
    assert refused.status_code == 403


def test_reactions_are_in_the_export_and_go_with_the_account(web, conn, mail_dir, event_id):
    reader = sign_in(web, mail_dir, READER)
    react(web, event_id, "thanks", reader)

    export = web.get("/v1/account/export", headers=reader.headers()).json()
    [reaction] = export["reactions"]
    assert (reaction["event_id"], reaction["kind"]) == (event_id, "thanks")
    assert reaction["headline"] == "Acme Logistics confirms cyberattack"

    assert web.delete("/v1/account", headers=reader.headers()).status_code == 204
    assert conn.execute("select count(*) from event_reactions").fetchone()[0] == 0
    assert web.get(f"/v1/events/{event_id}").json()["reactions"]["thanks"] == 0


def test_reactions_follow_their_incident_when_it_is_regrouped(web, conn, mail_dir, event_id):
    other = store(conn, record("bleepingcomputer", "Globex Bank discloses breach", hours=1))
    reader = sign_in(web, mail_dir, READER)
    react(web, other, "useful", reader)
    conn.execute("update events set view_count = 5 where id = %s", (other,))
    [moved] = [r.record_id for r in storage.event_records(conn, other)]

    deduplicator.move_record(conn, moved, event_id)

    assert storage.get_event(conn, other) is None
    merged = web.get(f"/v1/events/{event_id}", headers=reader.headers()).json()
    assert (merged["reactions"]["useful"], merged["my_reactions"], merged["views"]) == (
        1,
        ["useful"],
        5,
    )
