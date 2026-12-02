"""HTTP API seam: sessions (#24). A session is a random token the web server keeps in an
HTTP-only cookie; the API stores only its hash. Signing in always starts a new session and ends
the one the browser held. A reader can list their sessions and end any of them; every change
needs the request-forgery token the page was given.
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
OTHER = "other@example.com"


def test_a_reader_lists_their_sessions_and_sees_which_is_this_one(api, mail_dir, clock):
    laptop = sign_in(api, mail_dir, READER)
    clock.advance(minutes=20)
    phone = sign_in(api, mail_dir, READER)

    listed = api.get("/v1/account/sessions", headers=phone.headers())

    assert listed.status_code == 200
    assert listed.headers["cache-control"] == "no-store"
    sessions = listed.json()["sessions"]
    assert [s["current"] for s in sessions] == [True, False]
    assert set(sessions[0]) == {"id", "created_at", "last_seen_at", "expires_at", "current"}
    assert laptop.session not in listed.text and phone.session not in listed.text


def test_ending_another_session_signs_that_browser_out(api, mail_dir):
    laptop = sign_in(api, mail_dir, READER)
    phone = sign_in(api, mail_dir, READER)
    laptop_id = next(
        s["id"]
        for s in api.get("/v1/account/sessions", headers=phone.headers()).json()["sessions"]
        if not s["current"]
    )

    ended = api.delete(f"/v1/account/sessions/{laptop_id}", headers=phone.headers())

    assert ended.status_code == 204
    assert api.get("/v1/account", headers=laptop.headers()).status_code == 401
    assert api.get("/v1/account", headers=phone.headers()).status_code == 200


def test_signing_out_ends_the_session(api, mail_dir):
    browser = sign_in(api, mail_dir, READER)

    assert api.post("/v1/auth/sign-out", headers=browser.headers()).status_code == 204
    gone = api.get("/v1/account", headers=browser.headers())
    assert gone.status_code == 401
    assert gone.json() == {"detail": "Sign in first."}
    assert gone.headers["cache-control"] == "no-store"


def test_a_session_ends_after_30_days_unused_and_180_days_in_any_case(api, mail_dir, clock):
    idle = sign_in(api, mail_dir, READER)
    clock.advance(days=29)
    assert api.get("/v1/account", headers=idle.headers()).status_code == 200
    clock.advance(days=30, seconds=1)
    assert api.get("/v1/account", headers=idle.headers()).status_code == 401

    busy = sign_in(api, mail_dir, OTHER)
    for _ in range(15):  # used every 12 days, up to day 168
        assert api.get("/v1/account", headers=busy.headers()).status_code == 200
        clock.advance(days=12)
    clock.advance(days=1)
    assert api.get("/v1/account", headers=busy.headers()).status_code == 401


def test_only_a_hash_of_the_session_is_stored(api, mail_dir, database_url):
    browser = sign_in(api, mail_dir, READER)

    with psycopg.connect(database_url) as conn:
        rows = str(conn.execute("select * from sessions").fetchall())
    assert browser.session not in rows


# --- abuse cases --------------------------------------------------------------------------------


def test_a_session_value_chosen_before_sign_in_never_becomes_a_session(api, mail_dir):
    # Session fixation: an attacker plants a known cookie value in the victim's browser and
    # waits for the victim to sign in with it. The API mints every session itself.
    planted = "attacker-chosen-session-value-0123456789abcdef"
    browser = Browser(binding=new_binding(), session=planted)
    request_link(api, READER, browser)

    opened = open_link(api, link_token(messages_to(mail_dir, READER)[-1]), browser)

    assert opened.json()["session"] != planted
    assert api.get("/v1/account", headers={"x-compromised-session": planted}).status_code == 401


def test_signing_in_again_ends_the_session_the_browser_held(api, mail_dir):
    browser = sign_in(api, mail_dir, READER)
    before = browser.session

    sign_in(api, mail_dir, READER, browser)

    assert browser.session != before
    assert api.get("/v1/account", headers={"x-compromised-session": before}).status_code == 401
    assert api.get("/v1/account", headers=browser.headers()).status_code == 200


def test_a_change_without_the_forgery_token_is_refused(api, mail_dir):
    browser = sign_in(api, mail_dir, READER)
    session_id = api.get("/v1/account", headers=browser.headers()).json()["session"]["id"]
    without = {"x-compromised-session": browser.session}
    wrong = {**without, "x-compromised-csrf": "A" * 43}
    other = sign_in(api, mail_dir, OTHER)
    someone_elses = {**without, "x-compromised-csrf": other.csrf}

    for headers in (without, wrong, someone_elses):
        attempts = [
            api.post("/v1/account/services", json={"key": "microsoft"}, headers=headers),
            api.post("/v1/account/services/import", json={"names": ["Gmail"]}, headers=headers),
            api.delete(f"/v1/account/sessions/{session_id}", headers=headers),
            api.post("/v1/auth/sign-out", headers=headers),
            api.delete("/v1/account", headers=headers),
        ]
        assert [r.status_code for r in attempts] == [403] * 5
        assert {r.json()["detail"] for r in attempts} == {
            "This request did not come from the site's own page."
        }

    assert api.get("/v1/account/services", headers=browser.headers()).json()["services"] == []
    assert api.get("/v1/account", headers=browser.headers()).status_code == 200


def test_the_forgery_token_changes_with_the_session(api, mail_dir):
    browser = sign_in(api, mail_dir, READER)
    old_csrf = browser.csrf

    sign_in(api, mail_dir, READER, browser)

    assert browser.csrf != old_csrf
    stale = {"x-compromised-session": browser.session, "x-compromised-csrf": old_csrf}
    assert api.post("/v1/auth/sign-out", headers=stale).status_code == 403


def test_one_account_cannot_end_another_accounts_session(api, mail_dir):
    victim = sign_in(api, mail_dir, READER)
    attacker = sign_in(api, mail_dir, OTHER)
    victim_session = api.get("/v1/account", headers=victim.headers()).json()["session"]["id"]

    attempt = api.delete(f"/v1/account/sessions/{victim_session}", headers=attacker.headers())

    assert attempt.status_code == 404
    assert api.get("/v1/account", headers=victim.headers()).status_code == 200
    listed = api.get("/v1/account/sessions", headers=attacker.headers()).json()["sessions"]
    assert victim_session not in [s["id"] for s in listed]


def test_an_unknown_or_malformed_session_is_simply_signed_out(api, mail_dir):
    for value in ["", "x", "x" * 5000, "../../etc", "' or 1=1 --"]:
        response = api.get("/v1/account", headers={"x-compromised-session": value})
        assert response.status_code == 401
    assert api.get("/v1/account").status_code == 401
    assert api.delete("/v1/account/sessions/not-a-uuid").status_code in (401, 422)


def test_the_address_is_returned_only_to_its_owner(api, mail_dir):
    owner = sign_in(api, mail_dir, READER)
    other = sign_in(api, mail_dir, OTHER)

    seen_by_other = "".join(
        api.get(path, headers=other.headers()).text
        for path in [
            "/v1/account",
            "/v1/account/sessions",
            "/v1/account/services",
            "/v1/account/feed",
        ]
    )
    assert READER not in seen_by_other
    assert api.get("/v1/account", headers=owner.headers()).json()["email"] == READER
