"""HTTP API seam: exporting and deleting an account (#24). Both need a session signed in within
the last 10 minutes, so a session left open on a shared computer cannot take the reader's data
or remove their account. Deletion removes the address, the services, every session and every
outstanding sign-in link.
"""

import psycopg

from tests.api.accounts import (
    Browser,
    link_token,
    messages_to,
    new_binding,
    open_link,
    request_link,
    sign_in,
)

READER = "reader@example.com"


def test_a_reader_exports_everything_stored_about_their_account(api, mail_dir):
    browser = sign_in(api, mail_dir, READER)
    api.post("/v1/account/services", json={"key": "microsoft"}, headers=browser.headers())
    api.post("/v1/account/services", json={"name": "Corner Bakery"}, headers=browser.headers())

    response = api.get("/v1/account/export", headers=browser.headers())

    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    body = response.json()
    assert set(body) == {
        "exported_at",
        "account",
        "services",
        "sessions",
        "display_name",
        "reactions",
        "steps_done",
        "shares",
        "comments",
        "email",
        "teams",
    }
    assert body["account"]["email"] == READER
    assert [(s["key"], s["name"]) for s in body["services"]] == [
        ("microsoft", "Microsoft"),
        (None, "Corner Bakery"),
    ]
    assert len(body["sessions"]) == 1
    assert browser.session not in response.text


def test_export_needs_a_recent_sign_in(api, mail_dir, clock):
    browser = sign_in(api, mail_dir, READER)
    clock.advance(minutes=10, seconds=1)

    stale = api.get("/v1/account/export", headers=browser.headers())

    assert stale.status_code == 403
    assert stale.json() == {"detail": "fresh_sign_in_required"}
    assert READER not in stale.text


def test_a_reader_deletes_their_account_and_everything_goes(api, mail_dir, database_url):
    browser = sign_in(api, mail_dir, READER)
    other_browser = sign_in(api, mail_dir, READER)
    api.post("/v1/account/services", json={"key": "chrome"}, headers=browser.headers())
    request_link(api, READER)  # an outstanding link
    outstanding = link_token(messages_to(mail_dir, READER)[-1])
    keeper = sign_in(api, mail_dir, "keeper@example.com")
    api.post("/v1/account/services", json={"key": "chrome"}, headers=keeper.headers())

    deleted = api.delete("/v1/account", headers=browser.headers())

    assert deleted.status_code == 204
    assert api.get("/v1/account", headers=browser.headers()).status_code == 401
    assert api.get("/v1/account", headers=other_browser.headers()).status_code == 401
    assert (
        open_link(api, outstanding, Browser(binding=new_binding()), email=READER).status_code == 400
    )
    with psycopg.connect(database_url) as conn:
        stored = "\n".join(
            str(row)
            for table in ("accounts", "sign_in_links", "sessions", "account_services")
            for row in conn.execute(f"select * from {table}")
        )
        assert conn.execute("select count(*) from account_services").fetchone() == (1,)
    assert READER not in stored
    # The other account is untouched.
    assert api.get("/v1/account", headers=keeper.headers()).status_code == 200


def test_deleting_with_a_stale_session_is_refused_and_keeps_the_account(api, mail_dir, clock):
    browser = sign_in(api, mail_dir, READER)
    clock.advance(minutes=11)

    refused = api.delete("/v1/account", headers=browser.headers())

    assert refused.status_code == 403
    assert refused.json() == {"detail": "fresh_sign_in_required"}
    assert api.get("/v1/account", headers=browser.headers()).status_code == 200


def test_deleting_with_an_ended_session_is_refused(api, mail_dir):
    browser = sign_in(api, mail_dir, READER)
    api.post("/v1/auth/sign-out", headers=browser.headers())

    assert api.delete("/v1/account", headers=browser.headers()).status_code == 401


def test_after_a_fresh_sign_in_the_stale_browser_can_delete(api, mail_dir, clock):
    browser = sign_in(api, mail_dir, READER)
    clock.advance(hours=2)
    sign_in(api, mail_dir, READER, browser)

    assert api.delete("/v1/account", headers=browser.headers()).status_code == 204


def test_signing_in_after_deletion_starts_a_new_empty_account(api, mail_dir):
    browser = sign_in(api, mail_dir, READER)
    api.post("/v1/account/services", json={"key": "chrome"}, headers=browser.headers())
    api.delete("/v1/account", headers=browser.headers())

    again = Browser(binding=new_binding())
    request_link(api, READER, again)
    opened = open_link(api, link_token(messages_to(mail_dir, READER)[-1]), again)

    assert opened.json()["new_account"] is True
    headers = {"x-compromised-session": opened.json()["session"]}
    assert api.get("/v1/account/services", headers=headers).json()["services"] == []
