"""HTTP API seam: My services and the curated feed (#24).

A signed-in reader keeps a list of services: catalog entries by key, or names the catalog does
not know. The curated feed lists the incidents that involve them, by the lookup's own rule (a
vendor includes its products), newest first with the main list's cursor, and is never kept by a
cache. Importing the watch list a browser kept before signing in is one call.
"""

from datetime import UTC, datetime

import pytest

from compromised.pipeline import ingest
from tests.api.accounts import (
    sign_in,
)
from tests.samples import real_sample, sample_source, synthetic_sample

FETCHED_AT = datetime(2026, 11, 26, 14, 54, 7, tzinfo=UTC)
ONEPASSWORD = "1Password customer data stolen after employee GitHub account breach"
FIFA = "FIFA says hackers accessed ‘limited set of personal and business information’"
WINDOWS_ZERO_DAY = "[Synthetic test item] Windows zero-day exploited in attacks"
CHROME_CRITICAL = "[Synthetic test item] Critical Chrome flaw fixed in security update"
GMAIL_SPYWARE = "SYS010 malware abuses browser management to spy on Gmail, Outlook"


@pytest.fixture
def stories(conn):
    for source_id in ("bleepingcomputer", "therecord", "securityaffairs", "thehackernews"):
        ingest(
            conn, sample_source(source_id), real_sample(f"{source_id}.xml"), fetched_at=FETCHED_AT
        )
    ingest(
        conn,
        sample_source("securityweek"),
        synthetic_sample("vulnerability-gate.xml"),
        fetched_at=FETCHED_AT,
    )


@pytest.fixture
def reader(api, mail_dir):
    return sign_in(api, mail_dir, "reader@example.com")


def services(api, browser):
    response = api.get("/v1/account/services", headers=browser.headers())
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    return response.json()["services"]


def add(api, browser, **body):
    return api.post("/v1/account/services", json=body, headers=browser.headers())


def feed_titles(api, browser, **params):
    response = api.get("/v1/account/feed", params=params, headers=browser.headers())
    assert response.status_code == 200, response.text
    return [e["title"] for e in response.json()["events"]]


# --- the list -----------------------------------------------------------------------------------


def test_a_reader_adds_services_by_catalog_key_and_by_name(api, reader):
    by_key = add(api, reader, key="microsoft")
    by_alias = add(api, reader, name="  windows 11 ")
    free = add(api, reader, name="Corner Bakery Rewards")

    assert by_key.status_code == 201
    assert by_key.json()["key"] == "microsoft" and by_key.json()["name"] == "Microsoft"
    assert by_alias.json()["key"] == "windows"
    assert free.json() == {
        "id": free.json()["id"],
        "key": None,
        "name": "Corner Bakery Rewards",
        "logo_key": None,
    }
    assert [s["name"] for s in services(api, reader)] == [
        "Microsoft",
        "Windows",
        "Corner Bakery Rewards",
    ]


def test_adding_a_service_already_there_changes_nothing(api, reader):
    first = add(api, reader, key="windows").json()
    assert add(api, reader, name="Microsoft Windows").json()["id"] == first["id"]
    free = add(api, reader, name="Corner Bakery").json()
    assert add(api, reader, name="corner bakery").json()["id"] == free["id"]
    assert len(services(api, reader)) == 2


def test_a_reader_removes_a_service(api, reader):
    added = add(api, reader, key="chrome").json()

    removed = api.delete(f"/v1/account/services/{added['id']}", headers=reader.headers())

    assert removed.status_code == 204
    assert services(api, reader) == []
    again = api.delete(f"/v1/account/services/{added['id']}", headers=reader.headers())
    assert again.status_code == 404


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"key": "microsoft", "name": "Microsoft"},
        {"key": "not-a-catalog-key"},
        {"key": ""},
        {"name": ""},
        {"name": "   "},
        {"name": "\x00\x01"},
        {"name": "x" * 101},
        {"name": ["Microsoft"]},
        {"name": "Microsoft", "account_id": 1},
    ],
)
def test_a_service_that_is_not_one_is_refused(api, reader, body):
    response = add(api, reader, **body)

    assert response.status_code == 422
    assert services(api, reader) == []


def test_an_account_holds_at_most_100_services(api, reader):
    for i in range(100):
        assert add(api, reader, name=f"Service {i}").status_code == 201

    refused = add(api, reader, name="One too many")

    assert refused.status_code == 422
    assert refused.json() == {"detail": "You can keep up to 100 services. Remove one first."}
    assert len(services(api, reader)) == 100


def test_signed_out_there_are_no_services(api):
    assert api.get("/v1/account/services").status_code == 401
    assert api.get("/v1/account/feed").status_code == 401


# --- importing the browser's watch list ---------------------------------------------------------


def test_the_browsers_watch_list_is_imported_in_one_call(api, reader):
    add(api, reader, key="chrome")

    imported = api.post(
        "/v1/account/services/import",
        json={"names": ["Windows", "chrome", "FIFA", "windows 11", "Corner Bakery"]},
        headers=reader.headers(),
    )

    assert imported.status_code == 200
    assert imported.headers["cache-control"] == "no-store"
    assert [s["name"] for s in imported.json()["services"]] == [
        "Windows",
        "Chrome",
        "FIFA",
        "Corner Bakery",
    ]
    assert imported.json()["not_added"] == 0
    assert [s["name"] for s in services(api, reader)] == [
        "Chrome",
        "Windows",
        "FIFA",
        "Corner Bakery",
    ]


def test_an_import_fills_the_account_and_counts_what_did_not_fit(api, reader):
    for i in range(90):
        add(api, reader, name=f"Service {i}")

    imported = api.post(
        "/v1/account/services/import",
        json={"names": [f"Imported {i}" for i in range(15)]},
        headers=reader.headers(),
    )

    assert imported.json()["not_added"] == 5
    assert len(services(api, reader)) == 100


@pytest.mark.parametrize(
    "names", [[], ["x" * 101], [f"Name {i}" for i in range(51)], [1, 2], "Windows"]
)
def test_an_import_that_is_not_one_is_refused(api, reader, names):
    response = api.post(
        "/v1/account/services/import", json={"names": names}, headers=reader.headers()
    )

    assert response.status_code == 422
    assert services(api, reader) == []


# --- one account, not another's -----------------------------------------------------------------


def test_one_account_cannot_see_or_remove_another_accounts_services(api, mail_dir):
    victim = sign_in(api, mail_dir, "victim@example.com")
    attacker = sign_in(api, mail_dir, "attacker@example.com")
    kept = add(api, victim, name="Victim's Bank").json()

    attempt = api.delete(f"/v1/account/services/{kept['id']}", headers=attacker.headers())

    assert attempt.status_code == 404
    assert services(api, attacker) == []
    assert [s["id"] for s in services(api, victim)] == [kept["id"]]


# --- the curated feed ---------------------------------------------------------------------------


def test_the_feed_lists_only_incidents_involving_the_readers_services(api, reader, stories):
    add(api, reader, key="google")
    add(api, reader, name="fifa")

    titles = feed_titles(api, reader)

    # Google includes Chrome, as in the lookup; FIFA is a name the events use. Malware spying on
    # Gmail users matches no one: Gmail was neither hit nor the flawed product (2026-12-02 audit).
    assert sorted(titles) == sorted([CHROME_CRITICAL, FIFA])
    assert GMAIL_SPYWARE not in titles


def test_the_feed_matches_the_lookup_for_the_same_name(api, reader, stories):
    for name in ["Microsoft", "1Password", "Chrome"]:
        add(api, reader, name=name)

    looked_up = api.post("/v1/lookup", json={"names": ["Microsoft", "1Password", "Chrome"]})
    expected = {e["id"] for r in looked_up.json()["results"] for e in r["events"]}
    feed = api.get("/v1/account/feed", headers=reader.headers()).json()["events"]

    assert {e["id"] for e in feed} == expected
    assert WINDOWS_ZERO_DAY in [e["title"] for e in feed]


def test_the_feed_is_newest_first_with_the_main_lists_cursor(api, reader, stories):
    for name in ["Microsoft", "Google", "1Password", "FIFA"]:
        add(api, reader, name=name)
    everything = api.get("/v1/account/feed", headers=reader.headers()).json()["events"]
    assert len(everything) >= 4

    pages, cursor = [], None
    while True:
        params = {"limit": 2, **({"cursor": cursor} if cursor else {})}
        page = api.get("/v1/account/feed", params=params, headers=reader.headers()).json()
        pages.append(page["events"])
        cursor = page["next_cursor"]
        if not cursor:
            break

    assert [e["id"] for p in pages for e in p] == [e["id"] for e in everything]
    published = [e["published_at"] for e in everything]
    assert published == sorted(published, reverse=True)
    # Same shape as the main list, plus why each one is there.
    assert set(everything[0]) == set(api.get("/v1/events").json()["events"][0]) | {"because"}


def test_with_no_services_the_feed_is_empty(api, reader, stories):
    assert feed_titles(api, reader) == []


def test_a_tampered_feed_cursor_is_refused(api, reader, stories):
    add(api, reader, key="google")

    response = api.get(
        "/v1/account/feed", params={"cursor": "bm90LWEtY3Vyc29y"}, headers=reader.headers()
    )

    assert response.status_code == 400
    assert response.headers["cache-control"] == "no-store"


def test_the_feed_is_never_kept_by_a_cache(api, reader, stories):
    add(api, reader, key="google")

    response = api.get("/v1/account/feed", headers=reader.headers())

    assert response.headers["cache-control"] == "no-store"
