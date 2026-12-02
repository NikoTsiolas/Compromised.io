"""HTTP API seam: sign-in by emailed link (#24).

A reader gives an address; the API emails a link that works once, for 15 minutes, and stores
only its hash. Opening it in the browser that asked signs in at once; opening it in another
browser asks for the address it was sent to first, so a link someone else requested cannot sign
a reader into the wrong account. The first sign-in creates the account. Nothing in the answer to
a sign-in request says whether the address already has an account.
"""

import hashlib
import threading

import psycopg
import pytest

from compromised.ratelimit import Budgets
from tests.api.accounts import (
    Browser,
    inbox,
    link_token,
    make_client,
    messages_to,
    new_binding,
    open_link,
    request_link,
    sign_in,
)

READER = "reader@example.com"


def test_a_requested_link_arrives_by_email_and_signs_the_reader_in(api, mail_dir):
    browser = Browser(binding=new_binding())

    response = request_link(api, READER, browser)

    assert response.status_code == 202
    assert response.json() == {"status": "sent"}
    assert response.headers["cache-control"] == "no-store"
    [message] = inbox(mail_dir)
    assert message["to"] == READER
    assert message["subject"] == "Your sign-in link for Compromised"
    assert "works once" in message["text"]
    assert "15 minutes" in message["text"]
    assert "you can ignore this email" in message["text"]

    signed_in = open_link(api, link_token(message), browser)

    assert signed_in.status_code == 201
    body = signed_in.json()
    assert body["new_account"] is True
    assert len(body["session"]) >= 40
    assert signed_in.headers["cache-control"] == "no-store"
    account = api.get("/v1/account", headers={"x-compromised-session": body["session"]})
    assert account.status_code == 200
    assert account.json()["email"] == READER


def test_the_second_sign_in_finds_the_same_account(api, mail_dir):
    first = sign_in(api, mail_dir, READER)
    api.post(
        "/v1/account/services", json={"key": "microsoft"}, headers=first.headers()
    ).raise_for_status()

    browser = Browser(binding=new_binding())
    request_link(api, "  Reader@EXAMPLE.com ", browser)
    again = open_link(api, link_token(messages_to(mail_dir, READER)[-1]), browser)

    assert again.json()["new_account"] is False
    services = api.get(
        "/v1/account/services", headers={"x-compromised-session": again.json()["session"]}
    )
    assert [s["key"] for s in services.json()["services"]] == ["microsoft"]


def test_only_a_hash_of_the_link_is_stored(api, mail_dir, database_url):
    request_link(api, READER)
    token = link_token(inbox(mail_dir)[0])

    with psycopg.connect(database_url) as conn:
        dump = "\n".join(
            str(row)
            for table in ("sign_in_links", "accounts", "sessions")
            for row in conn.execute(f"select * from {table}")
        )
    assert token not in dump
    assert hashlib.sha256(token.encode()).hexdigest() in dump


# --- abuse cases --------------------------------------------------------------------------------


def test_a_used_link_cannot_be_replayed(api, mail_dir):
    browser = Browser(binding=new_binding())
    request_link(api, READER, browser)
    token = link_token(inbox(mail_dir)[0])
    assert open_link(api, token, browser).status_code == 201

    replay = open_link(api, token, browser)

    assert replay.status_code == 400
    assert replay.json() == {"detail": "This sign-in link has expired or was already used."}


def test_a_link_expires_after_15_minutes(api, mail_dir, clock):
    browser = Browser(binding=new_binding())
    request_link(api, READER, browser)
    token = link_token(inbox(mail_dir)[0])

    clock.advance(minutes=15, seconds=1)

    assert open_link(api, token, browser).status_code == 400


def test_a_link_still_works_just_before_it_expires(api, mail_dir, clock):
    browser = Browser(binding=new_binding())
    request_link(api, READER, browser)
    clock.advance(minutes=14, seconds=59)

    assert open_link(api, link_token(inbox(mail_dir)[0]), browser).status_code == 201


def test_a_link_opened_twice_at_once_signs_in_only_once(conn, database_url, mail_dir, clock):
    browser = Browser(binding=new_binding())
    with make_client(database_url, clock) as api:
        request_link(api, READER, browser)
        token = link_token(inbox(mail_dir)[0])
        statuses = []
        start = threading.Barrier(8)

        def attempt():
            start.wait()
            statuses.append(open_link(api, token, browser).status_code)

        threads = [threading.Thread(target=attempt) for _ in range(8)]
        for t in threads:
            t.start()
        for t in threads:
            t.join()

    assert sorted(statuses) == [201] + [400] * 7


@pytest.mark.parametrize(
    "tamper",
    [
        lambda t: t[:-1] + ("A" if t[-1] != "A" else "B"),
        lambda t: t[:-2],
        lambda t: t + "x",
        lambda t: "",
        lambda t: "x" * 5000,
        lambda t: t.upper(),
    ],
)
def test_a_tampered_link_is_refused_like_an_unknown_one(api, mail_dir, tamper):
    browser = Browser(binding=new_binding())
    request_link(api, READER, browser)
    token = link_token(inbox(mail_dir)[0])

    response = open_link(api, tamper(token), browser)

    assert response.status_code == 400
    assert response.json() == {"detail": "This sign-in link has expired or was already used."}
    # The real link still works afterwards: a wrong guess does not burn it.
    assert open_link(api, token, browser).status_code == 201


def test_a_link_opened_in_another_browser_asks_for_the_address_first(api, mail_dir):
    asked_from = Browser(binding=new_binding())
    request_link(api, READER, asked_from)
    token = link_token(inbox(mail_dir)[0])
    phone = Browser(binding=new_binding())

    without = open_link(api, token, phone)
    assert without.status_code == 403
    assert without.json() == {"detail": "confirm_email"}

    wrong = open_link(api, token, phone, email="someone@example.com")
    assert wrong.status_code == 403

    right = open_link(api, token, phone, email=" READER@example.com")
    assert right.status_code == 201


def test_a_link_for_someone_elses_address_cannot_sign_a_victim_in(api, mail_dir):
    # Login cross-site request forgery: the attacker asks for a link to their own account and
    # gets the victim's browser to open it. The victim's browser has no binding for it and the
    # victim does not know the attacker's address.
    attacker = Browser(binding=new_binding())
    request_link(api, "attacker@example.com", attacker)
    token = link_token(inbox(mail_dir)[0])
    victim = Browser(binding=new_binding())

    for guess in ["victim@example.com", "", "attacker@example.org"]:
        assert open_link(api, token, victim, email=guess).status_code in (403, 422)
    assert open_link(api, token, Browser(binding="")).status_code in (403, 422)


def test_five_wrong_addresses_use_the_link_up(api, mail_dir):
    request_link(api, READER, Browser(binding=new_binding()))
    token = link_token(inbox(mail_dir)[0])
    phone = Browser(binding=new_binding())
    for _ in range(5):
        assert open_link(api, token, phone, email="guess@example.com").status_code == 403

    assert open_link(api, token, phone, email=READER).status_code == 400


def test_a_new_link_does_not_cancel_an_earlier_unused_one(api, mail_dir):
    browser = Browser(binding=new_binding())
    request_link(api, READER, browser)
    request_link(api, READER, browser)
    first, second = (link_token(m) for m in inbox(mail_dir))

    assert first != second
    assert open_link(api, first, browser).status_code == 201


def test_signing_in_uses_up_every_other_outstanding_link_for_that_address(api, mail_dir):
    browser = Browser(binding=new_binding())
    request_link(api, READER, browser)
    request_link(api, READER, browser)
    first, second = (link_token(m) for m in inbox(mail_dir))

    assert open_link(api, second, browser).status_code == 201
    assert open_link(api, first, browser).status_code == 400


# --- enumeration --------------------------------------------------------------------------------


def _without_date(response):
    return (
        response.status_code,
        response.content,
        {k: v for k, v in response.headers.items() if k not in ("date", "content-length")},
    )


def test_the_answer_is_the_same_whether_or_not_the_address_has_an_account(api, mail_dir):
    sign_in(api, mail_dir, "known@example.com")

    known = request_link(api, "known@example.com")
    unknown = request_link(api, "unknown@example.com")

    assert _without_date(known) == _without_date(unknown)
    # Both get the same email: the request path never looks the account up.
    assert messages_to(mail_dir, "known@example.com")[-1]["text"].replace(
        link_token(messages_to(mail_dir, "known@example.com")[-1]), "T"
    ) == messages_to(mail_dir, "unknown@example.com")[-1]["text"].replace(
        link_token(messages_to(mail_dir, "unknown@example.com")[-1]), "T"
    )


def test_an_address_gets_at_most_three_links_in_15_minutes_without_the_answer_changing(
    api, mail_dir, clock
):
    sign_in(api, mail_dir, "known@example.com")
    clock.advance(minutes=20)
    answers = {"known@example.com": [], "unknown@example.com": []}
    for address, seen in answers.items():
        for _ in range(5):
            seen.append(_without_date(request_link(api, address)))

    assert answers["known@example.com"] == answers["unknown@example.com"]
    assert {a[0] for a in answers["known@example.com"]} == {202}
    assert len(messages_to(mail_dir, "unknown@example.com")) == 3
    assert len(messages_to(mail_dir, "known@example.com")) == 1 + 3

    clock.advance(minutes=15)
    request_link(api, "unknown@example.com")
    assert len(messages_to(mail_dir, "unknown@example.com")) == 4


def test_an_address_gets_at_most_ten_links_a_day(api, mail_dir, clock):
    for _ in range(12):
        request_link(api, READER)
        clock.advance(minutes=16)

    assert len(messages_to(mail_dir, READER)) == 10
    clock.advance(hours=24)
    request_link(api, READER)
    assert len(messages_to(mail_dir, READER)) == 11


def test_one_client_asking_for_many_addresses_is_refused(conn, database_url, mail_dir, clock):
    budgets = Budgets(per_minute=100_000, lookup_per_minute=100_000, sign_in_per_hour=10)
    with make_client(database_url, clock, budgets=budgets) as api:
        reader = {"x-compromised-client": "203.0.113.9"}
        statuses = [
            api.post(
                "/v1/auth/links",
                json={"email": f"n{i}@example.com", "binding": new_binding()},
                headers=reader,
            ).status_code
            for i in range(12)
        ]
        other = api.post(
            "/v1/auth/links",
            json={"email": "n0@example.com", "binding": new_binding()},
            headers={"x-compromised-client": "203.0.113.10"},
        )

    assert statuses == [202] * 10 + [429] * 2
    assert other.status_code == 202
    assert len(inbox(mail_dir)) == 11


# --- input --------------------------------------------------------------------------------------


@pytest.mark.parametrize(
    "address",
    [
        "",
        "no-at-sign.example.com",
        "two@@example.com",
        "a@b@example.com",
        "reader@localhost",
        "reader@example..com",
        "reader @example.com",
        "reader@exa mple.com",
        "reader\n@example.com",
        "reader@example.com\r\nBcc: other@example.com",
        "x" * 65 + "@example.com",
        "reader@" + "a" * 250 + ".com",
        "<reader@example.com>",
        "Reader <reader@example.com>",
    ],
)
def test_an_address_that_is_not_one_is_refused_without_repeating_it(api, mail_dir, address):
    response = request_link(api, address)

    assert response.status_code == 422
    assert response.json() == {"detail": "Enter an email address, like name@example.com."}
    assert inbox(mail_dir) == []


@pytest.mark.parametrize(
    "body",
    [
        {"email": READER},
        {"email": READER, "binding": "short"},
        {"email": READER, "binding": "x" * 200},
        {"email": READER, "binding": new_binding(), "extra": 1},
        {"email": [READER], "binding": new_binding()},
        "not an object",
    ],
)
def test_a_malformed_sign_in_request_is_refused(api, mail_dir, body):
    response = api.post("/v1/auth/links", json=body)

    assert response.status_code == 422
    assert inbox(mail_dir) == []


def test_addresses_are_normalised_but_not_rewritten(api, mail_dir):
    request_link(api, "  First.Last+news@Example.COM ")
    request_link(api, "first.last+news@example.com")
    request_link(api, "firstlast@example.com")

    assert [m["to"] for m in inbox(mail_dir)] == [
        "first.last+news@example.com",
        "first.last+news@example.com",
        "firstlast@example.com",
    ]


def test_an_internationalised_domain_is_kept_in_its_ascii_form(api, mail_dir):
    request_link(api, "reader@bücher.example")

    assert inbox(mail_dir)[0]["to"] == "reader@xn--bcher-kva.example"


# --- configuration ------------------------------------------------------------------------------


def test_without_a_mail_provider_in_production_sign_in_is_off_and_the_site_reads(
    conn, database_url, monkeypatch, clock
):
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("WEB_ORIGINS", "https://compromised.example")
    monkeypatch.setenv("WEB_SERVER_TOKEN", "web-token-for-account-tests-91c2")
    monkeypatch.delenv("MAIL_PROVIDER", raising=False)
    monkeypatch.delenv("RESEND_API_KEY", raising=False)

    with make_client(database_url, clock) as api:
        assert api.get("/v1/auth/status").json() == {"sign_in": False}
        refused = request_link(api, READER)
        assert refused.status_code == 503
        assert refused.json() == {"detail": "Signing in is not available right now."}
        assert api.get("/v1/events").status_code == 200


def test_the_development_sink_is_refused_in_production(monkeypatch):
    from compromised import config

    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("WEB_ORIGINS", "https://compromised.example")
    monkeypatch.setenv("MAIL_PROVIDER", "sink")

    with pytest.raises(SystemExit, match="MAIL_PROVIDER"):
        config.load()


def test_sign_in_status_says_when_it_is_available(api):
    response = api.get("/v1/auth/status")

    assert response.json() == {"sign_in": True}
    assert response.headers["cache-control"] == "public, max-age=60"


def test_account_routes_need_the_web_servers_secret(conn, database_url, mail_dir, clock):
    with make_client(database_url, clock) as api:
        browser = sign_in(api, mail_dir, READER)
        direct = api.get("/v1/account", headers={**browser.headers(), "x-compromised-web": "wrong"})
        no_secret_link = api.post(
            "/v1/auth/links",
            json={"email": READER, "binding": new_binding()},
            headers={"x-compromised-web": ""},
        )

    assert direct.status_code == 403
    assert no_secret_link.status_code == 403
