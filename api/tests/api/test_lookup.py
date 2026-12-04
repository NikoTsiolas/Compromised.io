"""HTTP API seam: the exposure lookup (#12). A reader's names go in a POST body, resolve through
the alias catalog, and come back grouped per name with that name's events from the last 90
days. Nothing a reader types is stored or logged, and no response can be kept by a shared cache.
"""

import logging
from datetime import UTC, datetime, timedelta

import psycopg
import pytest
from fastapi.testclient import TestClient
from psycopg import sql

from compromised import catalog, storage
from compromised.api import create_app
from compromised.pipeline import ingest
from compromised.ratelimit import Budgets
from tests.samples import real_sample, sample_source, synthetic_sample

FETCHED_AT = datetime(2026, 11, 26, 14, 54, 7, tzinfo=UTC)
NOW = datetime(2026, 11, 28, 12, 0, tzinfo=UTC)

ONEPASSWORD = "1Password customer data stolen after employee GitHub account breach"
FIFA = "FIFA says hackers accessed ‘limited set of personal and business information’"
WINDOWS_ZERO_DAY = "[Synthetic test item] Windows zero-day exploited in attacks"
WINDOWS_FIXED = "[Synthetic test item] Windows flaw fixed in security update"
CHROME_CRITICAL = "[Synthetic test item] Critical Chrome flaw fixed in security update"
GMAIL_SPYWARE = "SYS010 malware abuses browser management to spy on Gmail, Outlook"
# The Windows items are published 2 November 2026 at 10:00-12:00 UTC.
WINDOWS_PUBLISHED = datetime(2026, 11, 2, 12, 0, tzinfo=UTC)


@pytest.fixture(scope="module")
def loaded(database_url):
    with psycopg.connect(database_url, autocommit=True) as conn:
        storage.reset_for_tests(conn)
        for source_id in ("bleepingcomputer", "therecord", "securityaffairs", "thehackernews"):
            ingest(
                conn,
                sample_source(source_id),
                real_sample(f"{source_id}.xml"),
                fetched_at=FETCHED_AT,
            )
        ingest(
            conn,
            sample_source("securityweek"),
            synthetic_sample("vulnerability-gate.xml"),
            fetched_at=FETCHED_AT,
        )
    return database_url


@pytest.fixture(scope="module")
def client(loaded):
    # This module asks about lookup behaviour, not its rate limit (tests/api/test_rate_limit.py).
    unlimited = Budgets(per_minute=100_000, lookup_per_minute=100_000)
    app = create_app(database_url=loaded, clock=lambda: NOW, budgets=unlimited)
    with TestClient(app) as test_client:
        yield test_client


def lookup(client, *names):
    response = client.post("/v1/lookup", json={"names": list(names)})
    assert response.status_code == 200, response.text
    return response.json()


def titles(result):
    return [e["title"] for e in result["events"]]


# --- resolving names ---------------------------------------------------------------------------


def test_a_variant_name_resolves_through_the_catalog_to_the_same_organization(client):
    [plain] = lookup(client, "Windows")["results"]
    [variant] = lookup(client, "windows 11")["results"]
    [vendor_form] = lookup(client, "  Microsoft   Windows ")["results"]
    assert plain["match"] == {"key": "windows", "name": "Windows", "logo_key": "windows"}
    assert variant["match"] == plain["match"]
    assert vendor_form["match"] == plain["match"]
    assert WINDOWS_ZERO_DAY in titles(plain)
    assert titles(variant) == titles(plain) == titles(vendor_form)
    # The name comes back as the reader typed it, tidied, so the page can label the group.
    assert variant["name"] == "windows 11"
    assert vendor_form["name"] == "Microsoft Windows"


def test_a_vendor_finds_its_products_events_too(client):
    [microsoft] = lookup(client, "Microsoft")["results"]
    assert microsoft["match"]["key"] == "microsoft"
    assert WINDOWS_ZERO_DAY in titles(microsoft)
    [google] = lookup(client, "google")["results"]
    # Chrome and Gmail are Google's; no source of either event says "Google".
    assert titles(google) == [GMAIL_SPYWARE, CHROME_CRITICAL]


def test_several_names_come_back_grouped_per_name_in_the_order_asked(client):
    result = lookup(client, "1password", "Chrome", "FIFA")
    assert [r["name"] for r in result["results"]] == ["1password", "Chrome", "FIFA"]
    by_name = {r["name"]: titles(r) for r in result["results"]}
    assert by_name == {"1password": [ONEPASSWORD], "Chrome": [CHROME_CRITICAL], "FIFA": [FIFA]}
    assert result["window_days"] == 90


def test_a_name_that_matches_nothing_is_reported_as_such(client):
    [result] = lookup(client, "Zzyzx Holdings")["results"]
    assert result == {"name": "Zzyzx Holdings", "match": None, "events": []}


def test_a_known_name_with_no_reports_in_the_window_is_matched_with_no_events(client):
    [result] = lookup(client, "Netflix")["results"]
    assert result["match"]["name"] == "Netflix"
    assert result["events"] == []


def test_a_name_outside_the_catalog_matches_an_organization_the_events_name(client):
    # FIFA is named by the sources and stored as the event's organization; it is not in the
    # catalog, so the lookup matches the stored name, ignoring case.
    [result] = lookup(client, "fifa")["results"]
    assert result["match"] == {"key": None, "name": "FIFA", "logo_key": None}
    assert titles(result) == [FIFA]


def test_the_same_name_typed_twice_is_answered_once(client):
    result = lookup(client, "Chrome", "chrome ", "CHROME")
    assert [r["name"] for r in result["results"]] == ["Chrome"]


def test_each_event_has_the_feed_shape_with_trust(client):
    [result] = lookup(client, "1Password")["results"]
    [event] = result["events"]
    assert event["affected_organization"] == "1Password"
    assert event["trust"]["label"]
    assert event["sources"]


# --- the 90-day window -------------------------------------------------------------------------


def test_only_events_from_the_last_90_days_are_returned(loaded):
    inside = WINDOWS_PUBLISHED + timedelta(days=90) - timedelta(minutes=1)
    outside = WINDOWS_PUBLISHED + timedelta(days=90) + timedelta(minutes=1)
    with TestClient(create_app(database_url=loaded, clock=lambda: inside)) as c:
        assert WINDOWS_ZERO_DAY in titles(lookup(c, "Windows")["results"][0])
    with TestClient(create_app(database_url=loaded, clock=lambda: outside)) as c:
        assert WINDOWS_ZERO_DAY not in titles(lookup(c, "Windows")["results"][0])


# --- caching -----------------------------------------------------------------------------------


def test_a_lookup_answer_is_never_stored_by_any_cache(client):
    response = client.post("/v1/lookup", json={"names": ["Chrome"]})
    assert response.headers["cache-control"] == "no-store"


def test_lookup_only_accepts_names_in_a_post_body(client):
    # A GET with names in the query string would put them in access logs and caches.
    assert client.get("/v1/lookup", params={"names": "Chrome"}).status_code == 405


def test_the_suggestion_list_is_the_whole_catalog_and_publicly_cacheable(client):
    response = client.get("/v1/lookup/names")
    assert response.status_code == 200
    assert response.headers["cache-control"] == "public, max-age=300"
    names = response.json()["names"]
    windows = next(n for n in names if n["key"] == "windows")
    assert windows == {
        "key": "windows",
        "name": "Windows",
        "aliases": ["Windows 10", "Windows 11", "Microsoft Windows"],
        "logo_key": "windows",
        # The web address its logo is asked for by (logos coverage, 2026-12-04).
        "domain": "windows.com",
        "people_use": True,
        "from_incidents": False,
    }
    # An organisation known only from its incidents has an address only where one was checked by
    # hand (catalog "domains_by_name"); none is ever guessed from its name.
    checked = {"fifa.com", "flightcentre.com"}  # among the incidents this suite loads
    assert {n["domain"] for n in names if n["from_incidents"]} <= checked | {None}
    # Only organizations and products: no reporters, agencies, countries or threat actors.
    assert not any(n["name"] in {"France", "Lazarus Group", "CISA"} for n in names)


# --- hostile and oversized input ---------------------------------------------------------------


@pytest.mark.parametrize(
    "hostile",
    [
        "'; drop table events; --",
        "Chrome' or '1'='1",
        "%",
        "_",
        "\\",
        "<script>alert(1)</script>",
        "Chrome\x00",
        "\u202eemorhC",
        "Windows 11; select pg_sleep(5)",
    ],
)
def test_hostile_names_are_treated_as_plain_text(client, loaded, hostile):
    [result] = lookup(client, hostile)["results"]
    # Matching is exact after tidying, so no wildcard or quote widens it.
    assert result["events"] == [] or result["match"]["key"] == "chrome"
    with psycopg.connect(loaded) as conn:
        assert conn.execute("select count(*) from events").fetchone()[0] > 0


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"names": []},
        {"names": "Chrome"},
        {"names": [1, 2]},
        {"names": [None]},
        {"names": [["Chrome"]]},
        {"names": ["   "]},
        {"names": ["\x00\x01"]},
        {"names": ["x" * 101]},
        {"names": [f"name {i}" for i in range(21)]},
        {"names": ["Chrome"], "email": "reader@example.com"},
    ],
)
def test_malformed_or_oversized_requests_are_refused(client, body):
    response = client.post("/v1/lookup", json=body)
    assert response.status_code == 422
    # The refusal never echoes what was sent.
    assert "Chrome" not in response.text and "reader@" not in response.text
    assert "name " not in response.text and "xxxx" not in response.text


def test_a_body_that_is_not_json_is_refused(client):
    response = client.post(
        "/v1/lookup", content=b"names=Chrome", headers={"content-type": "text/plain"}
    )
    assert response.status_code == 422


def test_twenty_names_of_100_characters_are_accepted(client):
    names = [f"{i:02d}" + "y" * 98 for i in range(20)]
    assert len(lookup(client, *names)["results"]) == 20


# --- nothing stored, nothing logged ------------------------------------------------------------

MARKER = "Quokka Marker Holdings 7f3a"


def test_nothing_the_reader_types_is_stored_or_logged(client, loaded, caplog):
    with psycopg.connect(loaded, autocommit=True) as conn:
        before = _rows_containing(conn, "quokka marker")
    caplog.set_level(logging.DEBUG)
    lookup(client, MARKER, "Chrome")
    client.post("/v1/lookup", json={"names": [MARKER, 5]})  # a refused request too
    assert "quokka" not in caplog.text.casefold()
    with psycopg.connect(loaded, autocommit=True) as conn:
        assert _rows_containing(conn, "quokka marker") == before == 0


def _rows_containing(conn, needle: str) -> int:
    """Rows, in every table of the schema, whose text contains ``needle`` (any case)."""
    tables = [
        r[0]
        for r in conn.execute(
            "select tablename from pg_tables where schemaname = current_schema()"
        ).fetchall()
    ]
    total = 0
    for table in tables:
        total += conn.execute(
            sql.SQL("select count(*) from {} t where t::text ilike %s").format(
                sql.Identifier(table)
            ),
            (f"%{needle}%",),
        ).fetchone()[0]
    return total


def test_the_browser_suites_fixed_clock_works_only_in_the_test_environment(loaded, monkeypatch):
    # 2027-03-01 puts the November 2026 events outside the window.
    monkeypatch.setenv("TEST_NOW", "2027-03-01T00:00:00+00:00")
    monkeypatch.setenv("ENVIRONMENT", "test")
    with TestClient(create_app(database_url=loaded)) as c:
        assert titles(lookup(c, "Windows")["results"][0]) == []
    # Anywhere else the variable is ignored: the window ends at the real time.
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("WEB_ORIGINS", "https://compromised.example")
    monkeypatch.setenv("WEB_SERVER_TOKEN", "s3cret-for-tests")
    with TestClient(create_app(database_url=loaded)) as c:
        ignored = titles(lookup(c, "Windows")["results"][0])
    real = datetime.now(UTC)
    with TestClient(create_app(database_url=loaded, clock=lambda: real)) as c:
        assert ignored == titles(lookup(c, "Windows")["results"][0])


def test_the_picker_list_opens_with_one_of_each_kind_not_one_maker_s_products(client):
    # The lead, 2026-12-04: the picker opened with twelve Microsoft entries, eleven Apple and nine
    # Google. Its first screen (48 names) is the everyday services people use across kinds; a
    # maker's other products come after it, and every name is still in the list.
    names = client.get("/v1/lookup/names").json()["names"]
    first = names[:48]
    by_domain: dict[str, int] = {}
    for n in first:
        if n["domain"]:
            by_domain[n["domain"]] = by_domain.get(n["domain"], 0) + 1
    assert max(by_domain.values()) <= 2, by_domain
    shown = [n["name"] for n in first]
    # the big platforms once each, and the kinds a reader looks for, near the top
    for wanted in ("Google", "Apple", "Microsoft", "Amazon", "WhatsApp", "PayPal", "Netflix"):
        assert wanted in shown[:16], wanted
    for kind in (
        {"JPMorgan Chase", "Bank of America", "Barclays", "HSBC", "Revolut", "Monzo"},
        {"Verizon", "AT&T", "T-Mobile", "Vodafone", "O2", "EE"},
        {"Spotify", "Disney+", "Prime Video", "YouTube"},
        {"eBay", "Walmart", "Target", "Tesco", "Temu", "Shein"},
    ):
        assert kind & set(shown[:40]), kind
    # products follow their maker rather than crowd the start
    assert "Microsoft Excel" not in shown and "Apple Vision Pro" not in shown
    # nothing is lost: every catalog entry is still offered, once
    keys = [n["key"] for n in names]
    assert len(keys) == len(set(keys))
    assert {o.key for o in catalog.load().organizations} <= set(keys)
