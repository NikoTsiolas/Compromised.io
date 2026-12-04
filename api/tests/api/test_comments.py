"""HTTP API seam: comments on an incident (docs/api-comments.md).

Niko's rules, 2026-12-03 (docs/wiki/accounts-and-privacy.md, "Comments allowed"): signed-in
only, text only, no links, email addresses or phone numbers, a warning beside every comment box,
a report control on every comment, every comment held until approved. He is the only moderator,
through a command on his own machine (compromised.moderate), never an HTTP route.

Every story is synthetic (example.com) and every address is a fake one at example.com.
"""

import pytest
from fastapi.testclient import TestClient

from compromised import comment_text, moderate, rebuild, storage
from compromised.api import create_app
from compromised.pipeline import deduplicator
from compromised.ratelimit import Budgets
from tests.api.accounts import UNLIMITED, WEB_TOKEN, sign_in
from tests.pipeline.test_incident_substance import record, store

READER = "commenter@example.com"
OTHER = "other@example.com"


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
def web(conn, database_url, mail_dir, clock):
    app = create_app(database_url=database_url, clock=clock, budgets=UNLIMITED)
    with TestClient(app, headers={"x-compromised-web": WEB_TOKEN}) as client:
        yield client


def post(web, event_id, browser, text, **body):
    return web.post(
        f"/v1/events/{event_id}/comments", json={"text": text, **body}, headers=browser.headers()
    )


def read(web, event_id, browser=None, **params):
    headers = browser.headers(csrf=False) if browser else {}
    return web.get(f"/v1/events/{event_id}/comments", params=params, headers=headers)


def approve_all(conn, clock):
    for c in moderate.held(conn):
        moderate.decide(conn, c["id"], "approve", clock())


# --- posting -------------------------------------------------------------------------------------


def test_posting_needs_a_session_and_the_forgery_token(web, mail_dir, event_id):
    assert web.post(f"/v1/events/{event_id}/comments", json={"text": "hi"}).status_code == 401
    reader = sign_in(web, mail_dir, READER)
    forged = web.post(
        f"/v1/events/{event_id}/comments",
        json={"text": "hi"},
        headers=reader.headers(csrf=False),
    )
    assert forged.status_code == 403
    assert post(web, 999_999, reader, "hi").status_code == 404


def test_a_new_comment_is_held_and_only_its_author_sees_it_waiting(web, conn, mail_dir, event_id):
    reader = sign_in(web, mail_dir, READER)
    posted = post(web, event_id, reader, "Changed my password, thanks for the steps.")
    assert posted.status_code == 201
    assert posted.headers["cache-control"] == "no-store"
    comment = posted.json()["comment"]
    assert comment["state"] == "waiting" and comment["mine"] is True
    assert comment["name"] == "Anonymous"  # no display name set

    public = read(web, event_id)
    assert public.status_code == 200
    assert public.json()["comments"] == [] and public.json()["total"] == 0
    assert public.headers["cache-control"] == "public, max-age=60"

    mine = read(web, event_id, reader).json()
    assert [c["text"] for c in mine["waiting"]] == ["Changed my password, thanks for the steps."]
    assert mine["comments"] == []
    other = sign_in(web, mail_dir, OTHER)
    assert read(web, event_id, other).json()["waiting"] == []


def test_a_refused_comment_says_why_and_stores_nothing(web, conn, mail_dir, event_id):
    reader = sign_in(web, mail_dir, READER)
    refused = post(web, event_id, reader, "Details at example dot com")
    assert refused.status_code == 422
    assert refused.json() == {
        "detail": comment_text.REASONS["link"],
        "rule": "link",
    }
    assert conn.execute("select count(*) from comments").fetchone()[0] == 0


def test_the_name_shown_is_the_display_name_unless_the_reader_asks_for_anonymous(
    web, conn, mail_dir, clock, event_id
):
    reader = sign_in(web, mail_dir, READER)
    web.put("/v1/account/display-name", json={"display_name": "Sam"}, headers=reader.headers())
    named = post(web, event_id, reader, "First one").json()["comment"]
    hidden = post(web, event_id, reader, "Second one", anonymous=True).json()["comment"]
    assert (named["name"], hidden["name"]) == ("Sam", "Anonymous")


def test_posting_is_rate_limited_per_account(web, conn, mail_dir, clock, event_id):
    reader = sign_in(web, mail_dir, READER)
    codes = [
        post(web, event_id, reader, f"Comment number {n}").status_code
        for n in ("one", "two", "three", "four")
    ]
    assert codes == [201, 201, 201, 429]
    clock.advance(minutes=11)
    assert post(web, event_id, reader, "Later comment").status_code == 201


def test_a_reader_has_at_most_a_few_comments_waiting(web, conn, mail_dir, clock, event_id):
    reader = sign_in(web, mail_dir, READER)
    for n in range(moderate.MAX_WAITING):
        clock.advance(minutes=11)
        assert post(web, event_id, reader, f"Waiting comment {'x' * n}").status_code == 201
    clock.advance(minutes=11)
    full = post(web, event_id, reader, "One too many")
    assert full.status_code == 429
    assert "waiting" in full.json()["detail"]


def test_the_body_accepts_only_text_and_the_anonymous_choice(web, mail_dir, event_id):
    reader = sign_in(web, mail_dir, READER)
    for body in ({"text": 5}, {"text": "hi", "image": "x"}, {"text": "hi", "parent_id": 1}, {}):
        response = web.post(f"/v1/events/{event_id}/comments", json=body, headers=reader.headers())
        assert response.status_code == 422, body


# --- reading ---------------------------------------------------------------------------------------


def test_approved_comments_are_public_paged_and_counted(web, conn, mail_dir, clock, event_id):
    reader = sign_in(web, mail_dir, READER)
    for n in ("one", "two", "three"):
        clock.advance(minutes=11)
        post(web, event_id, reader, f"Comment {n}")
    approve_all(conn, clock)

    first = read(web, event_id, limit=2).json()
    assert first["total"] == 3
    assert [c["text"] for c in first["comments"]] == ["Comment one", "Comment two"]
    assert all(c["state"] == "approved" for c in first["comments"])
    assert set(first["comments"][0]) == {"id", "name", "text", "posted_at", "state", "mine"}
    rest = read(web, event_id, limit=2, after=first["next"]).json()
    assert [c["text"] for c in rest["comments"]] == ["Comment three"]
    assert rest["next"] is None
    assert first["notice"] == moderate.NOTICE
    assert first["max_length"] == comment_text.MAX_LENGTH


def test_comments_follow_an_incident_that_was_joined_into_another(
    web, conn, mail_dir, clock, event_id
):
    reader = sign_in(web, mail_dir, READER)
    other = store(conn, record("bleepingcomputer", "Globex Bank discloses breach", hours=1))
    post(web, other, reader, "On the joined incident")
    approve_all(conn, clock)
    [moved] = [r.record_id for r in storage.event_records(conn, other)]
    deduplicator.move_record(conn, moved, event_id)  # ``other`` is emptied and redirects

    assert [c["text"] for c in read(web, event_id).json()["comments"]] == ["On the joined incident"]
    assert [c["text"] for c in read(web, other).json()["comments"]] == ["On the joined incident"]


def test_a_split_keeps_comments_with_the_part_that_keeps_the_address(
    web, conn, database_url, mail_dir, clock
):
    from tests.pipeline.test_rebuild import merged_wrongly

    outlook, _ = merged_wrongly(conn)
    reader = sign_in(web, mail_dir, READER)
    post(web, outlook, reader, "About Outlook")
    found = rebuild.plan(conn, database_url)
    assert any("comments" in line for line in rebuild.describe(conn, found))
    rebuild.apply(conn, found)
    assert conn.execute("select event_id from comments").fetchone() == (outlook,)


# --- reporting -------------------------------------------------------------------------------------


def test_a_reported_comment_goes_back_to_held_and_a_reader_reports_once(
    web, conn, mail_dir, clock, event_id
):
    author = sign_in(web, mail_dir, READER)
    comment = post(web, event_id, author, "A fine comment").json()["comment"]
    approve_all(conn, clock)
    other = sign_in(web, mail_dir, OTHER)

    assert web.post(f"/v1/comments/{comment['id']}/report").status_code == 401
    first = web.post(f"/v1/comments/{comment['id']}/report", headers=other.headers())
    assert first.status_code == 202
    assert read(web, event_id).json()["total"] == 0
    assert [c["reports"] for c in moderate.held(conn)] == [1]

    moderate.decide(conn, comment["id"], "approve", clock())
    again = web.post(f"/v1/comments/{comment['id']}/report", headers=other.headers())
    assert again.status_code == 202  # answered the same, but not counted again
    assert read(web, event_id).json()["total"] == 1
    assert conn.execute("select count(*) from comment_reports").fetchone()[0] == 1


def test_only_a_public_comment_can_be_reported(web, conn, mail_dir, clock, event_id):
    author = sign_in(web, mail_dir, READER)
    held = post(web, event_id, author, "Not yet approved").json()["comment"]
    other = sign_in(web, mail_dir, OTHER)
    assert web.post(f"/v1/comments/{held['id']}/report", headers=other.headers()).status_code == 404
    assert web.post("/v1/comments/999999/report", headers=other.headers()).status_code == 404


# --- deleting -----------------------------------------------------------------------------------


def test_the_author_deletes_their_own_comment_and_no_one_else_can(
    web, conn, mail_dir, clock, event_id
):
    author = sign_in(web, mail_dir, READER)
    comment = post(web, event_id, author, "Delete me").json()["comment"]
    approve_all(conn, clock)
    other = sign_in(web, mail_dir, OTHER)
    assert web.delete(f"/v1/comments/{comment['id']}", headers=other.headers()).status_code == 404
    assert (
        web.delete(f"/v1/comments/{comment['id']}", headers=author.headers(csrf=False)).status_code
        == 403
    )
    assert web.delete(f"/v1/comments/{comment['id']}", headers=author.headers()).status_code == 204
    assert conn.execute("select count(*) from comments").fetchone()[0] == 0


def test_comments_and_reports_go_with_the_account_and_are_in_its_export(
    web, conn, mail_dir, clock, event_id
):
    author = sign_in(web, mail_dir, READER)
    post(web, event_id, author, "Mine")
    exported = web.get("/v1/account/export", headers=author.headers(csrf=False)).json()
    assert [c["text"] for c in exported["comments"]] == ["Mine"]
    assert exported["comments"][0]["state"] == "held"

    deleted = web.request("DELETE", "/v1/account", headers=author.headers())
    assert deleted.status_code in (200, 204), deleted.text
    assert conn.execute("select count(*) from comments").fetchone()[0] == 0


def test_nothing_about_the_device_or_address_is_stored_with_a_comment(conn, database_url):
    columns = {
        r[0]
        for r in conn.execute(
            "select column_name from information_schema.columns"
            " where table_name in ('comments', 'comment_reports') and table_schema = 'public'"
        )
    }
    assert columns == {
        "id",
        "event_id",
        "account_id",
        "body",
        "shown_name",
        "posted_at",
        "state",
        "decided_at",
        "comment_id",
    }


# --- moderation ------------------------------------------------------------------------------------


def test_moderation_lists_held_comments_and_decides_them(web, conn, mail_dir, clock, event_id):
    author = sign_in(web, mail_dir, READER)
    keep = post(web, event_id, author, "Keep this").json()["comment"]
    clock.advance(minutes=11)
    drop = post(web, event_id, author, "Reject this").json()["comment"]
    listed = moderate.held(conn)
    assert [c["id"] for c in listed] == [keep["id"], drop["id"]]
    assert listed[0]["incident"] == "Acme Logistics confirms cyberattack"
    assert "email" not in listed[0] and "account_id" not in listed[0]

    moderate.decide(conn, keep["id"], "approve", clock())
    moderate.decide(conn, drop["id"], "reject", clock())
    assert moderate.held(conn) == []
    assert [c["text"] for c in read(web, event_id).json()["comments"]] == ["Keep this"]
    moderate.decide(conn, keep["id"], "remove", clock())
    assert read(web, event_id).json()["total"] == 0


def test_the_moderation_command_prints_text_safely(conn, capsys):
    # Text reaching Niko's terminal never carries control sequences (they are refused on posting
    # too; this is the second guard).
    assert moderate.printable("ok\x1b[2Jcleared\u202e") == "ok\\x1b[2Jcleared\\u202e"


def test_no_moderation_route_exists_over_http(web):
    paths = {r.path for r in web.app.routes}
    assert not any("moderat" in p or "admin" in p or "approve" in p for p in paths)


# --- untrusted text --------------------------------------------------------------------------------


def test_comment_text_never_reaches_search_or_the_incident(web, conn, mail_dir, clock, event_id):
    author = sign_in(web, mail_dir, READER)
    post(web, event_id, author, "Zyxwvut quokka")
    approve_all(conn, clock)
    assert web.get("/v1/search", params={"q": "quokka"}).json()["events"] == []
    page = web.get(f"/v1/events/{event_id}").json()
    assert "quokka" not in str(page)


def test_the_comment_routes_have_their_own_rate_budget():
    from compromised.ratelimit import ENGAGEMENT_PATH

    assert ENGAGEMENT_PATH.match("/v1/events/12/comments")
    assert ENGAGEMENT_PATH.match("/v1/comments/7/report")
    assert ENGAGEMENT_PATH.match("/v1/comments/7")
    assert Budgets().engagement_per_minute <= 30


def test_nothing_that_feeds_the_ai_verdicts_scores_or_matching_reads_comments():
    from pathlib import Path

    src = Path(__file__).parents[2] / "src" / "compromised"
    readers = {
        p.relative_to(src).as_posix()
        for p in src.rglob("*.py")
        if "comment" in p.read_text("utf-8").lower()
        and (
            "from comments" in p.read_text("utf-8")
            or "comment_text" in p.read_text("utf-8")
            or "import comments" in p.read_text("utf-8")
            or " comments," in p.read_text("utf-8")
        )
    }
    feeding = [
        r
        for r in readers
        if r.startswith("pipeline/")
        or r
        in {
            "verdicts.py",
            "matching.py",
            "enricher.py",
            "worker.py",
            "reclassify.py",
            "substance.py",
        }
    ]
    assert feeding == []
