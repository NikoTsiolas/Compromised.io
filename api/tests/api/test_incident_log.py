"""HTTP API seam for the incident log's globe and calendar (#18).

Fixtures: tests/fixtures/synthetic/incident-log.xml (press items about 1Password and Shopify,
which the catalog places in Canada; Adobe, in the United States; Fabrikam Freight, outside the
catalog with no country anywhere; a commentary piece; and Revolut, the earliest report, on 19
October), plus the real Ransomware.live capture and the synthetic press item that joins its
Exceptional Healthcare claim (Ransomware.live gives that victim's country as US). The other two
claims are reported by nobody else. Expected values were worked out by hand from those items.
"""

from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient

from compromised.api import create_app
from compromised.pipeline import ingest, msrc
from compromised.pipeline.scope import HIT_RULE
from compromised.sources import by_id
from tests.samples import real_sample, synthetic_sample

NOW = datetime(2026, 11, 28, 12, 0, tzinfo=UTC)


def client_at(database_url, now: datetime = NOW) -> TestClient:
    return TestClient(create_app(database_url=database_url, clock=lambda: now))


@pytest.fixture
def log(conn):
    fetched = datetime(2026, 11, 26, 16, 5, tzinfo=UTC)
    ingest(conn, by_id("securityweek"), synthetic_sample("incident-log.xml"), fetched_at=fetched)
    ingest(conn, by_id("ransomware-live"), real_sample("ransomware-live.xml"), fetched_at=fetched)
    ingest(
        conn,
        by_id("securityweek"),
        synthetic_sample("press-on-a-ransomware-claim.xml"),
        fetched_at=fetched,
    )


def names(incidents) -> list[str]:
    return [i["name"] for i in incidents]


def test_places_put_each_incident_where_its_organisation_is_based(log, database_url):
    with client_at(database_url) as client:
        response = client.get("/v1/places")

    assert response.status_code == 200
    assert response.headers["cache-control"] == "public, max-age=60"
    body = response.json()
    assert body["days"] == 30
    assert body["total"] == 5
    # Fabrikam Freight has no country in the catalog or in any source: counted, never guessed.
    assert body["unplaced"] == 1
    # Each incident is named by its headline (#22).
    assert names(body["unplaced_incidents"]) == [
        "[Synthetic test item] Fabrikam Freight data breach exposes shipping records"
    ]
    assert [(p["country"], p["name"], p["count"]) for p in body["places"]] == [
        ("CA", "Canada", 2),
        ("US", "United States", 2),
    ]
    canada, united_states = body["places"]
    assert (canada["lat"], canada["lon"]) == (56.1, -106.3)
    # Newest first within a place.
    assert names(canada["incidents"]) == [
        "[Synthetic test item] Shopify data breach exposes merchant details",
        "[Synthetic test item] 1Password data breach exposes customer email addresses",
    ]
    # Adobe from the catalog; Exceptional Healthcare from Ransomware.live's own country field.
    exceptional, adobe = names(united_states["incidents"])
    assert "Exceptional Healthcare" in exceptional
    assert adobe == "[Synthetic test item] Adobe data breach leaks account records"
    assert set(united_states["incidents"][0]) == {"id", "name", "published_at"}


def test_places_period_is_bounded_and_older_incidents_fall_outside_it(log, database_url):
    with client_at(database_url) as client:
        week = client.get("/v1/places", params={"days": 7}).json()
        quarter = client.get("/v1/places", params={"days": 90}).json()
        too_long = client.get("/v1/places", params={"days": 91})
        too_short = client.get("/v1/places", params={"days": 0})

    # 21 Nov 12:00 onward: Shopify, Fabrikam Freight and Exceptional Healthcare.
    assert week["total"] == 3
    assert [(p["country"], p["count"]) for p in week["places"]] == [("CA", 1), ("US", 1)]
    # Revolut (19 October, the catalog places it in the United Kingdom) joins.
    assert quarter["total"] == 6
    assert ("GB", 1) in [(p["country"], p["count"]) for p in quarter["places"]]
    assert too_long.status_code == 422
    assert too_short.status_code == 422


def test_places_before_anything_is_stored_are_empty(conn, database_url):
    with client_at(database_url) as client:
        body = client.get("/v1/places").json()

    assert (body["total"], body["places"], body["unplaced"]) == (0, [], 0)


def test_days_count_incidents_by_the_day_they_first_became_public(log, database_url):
    with client_at(database_url) as client:
        response = client.get("/v1/days", params={"days": 45})

    assert response.status_code == 200
    assert response.headers["cache-control"] == "public, max-age=60"
    body = response.json()
    # The first check was on 26 November and reads sources back 30 days: 27 October.
    assert body["first_tracked_day"] == "2026-10-27"
    days = {d["date"]: d for d in body["days"]}
    assert len(body["days"]) == 45
    assert body["days"][0]["date"] == "2026-10-15"
    assert body["days"][-1]["date"] == "2026-11-28"
    counted = {d["date"]: d["count"] for d in body["days"] if d["count"]}
    # Commentary on 21 November and the two unreported claims on 26 November never count.
    assert counted == {"2026-10-19": 1, "2026-11-20": 2, "2026-11-22": 2, "2026-11-26": 1}
    assert names(days["2026-11-20"]["incidents"]) == [
        "[Synthetic test item] Adobe data breach leaks account records",
        "[Synthetic test item] 1Password data breach exposes customer email addresses",
    ]


def test_days_before_tracking_began_are_not_tracked_rather_than_empty(log, database_url):
    with client_at(database_url) as client:
        days = client.get("/v1/days", params={"days": 45}).json()["days"]

    by_date = {d["date"]: d for d in days}
    assert (by_date["2026-10-26"]["tracked"], by_date["2026-10-26"]["count"]) == (False, 0)
    assert by_date["2026-10-27"]["tracked"] is True
    # Nothing recorded, but tracked.
    assert (by_date["2026-11-21"]["tracked"], by_date["2026-11-21"]["count"]) == (True, 0)
    # A day before that holding an incident (a press feed's older story) is not "untracked".
    assert (by_date["2026-10-19"]["tracked"], by_date["2026-10-19"]["count"]) == (True, 1)
    # 15 to 26 October, less 19 October.
    assert sum(not d["tracked"] for d in days) == 11


def test_an_old_story_in_a_press_feed_does_not_move_the_start_of_tracking(conn, database_url):
    # A feed's first check can carry a story months old; tracking still starts from the check.
    fetched = datetime(2026, 11, 26, 16, 5, tzinfo=UTC)
    ingest(conn, by_id("securityweek"), synthetic_sample("incident-log.xml"), fetched_at=fetched)
    later = datetime(2026, 11, 27, 9, 0, tzinfo=UTC)
    ingest(conn, by_id("ransomware-live"), real_sample("ransomware-live.xml"), fetched_at=later)

    with client_at(database_url) as client:
        body = client.get("/v1/days").json()

    assert body["first_tracked_day"] == "2026-10-27"


def test_days_before_anything_is_stored_say_tracking_has_not_begun(conn, database_url):
    with client_at(database_url) as client:
        body = client.get("/v1/days").json()

    assert body["first_tracked_day"] is None
    assert len(body["days"]) == 91
    assert not any(d["tracked"] for d in body["days"])


def test_days_window_is_bounded(log, database_url):
    with client_at(database_url) as client:
        assert client.get("/v1/days", params={"days": 6}).status_code == 422
        assert client.get("/v1/days", params={"days": 367}).status_code == 422


def test_an_incident_is_named_by_its_headline_never_a_template(log, database_url):
    # #22 retired "<organisation> <category>": a template claimed more than the sources said.
    with client_at(database_url) as client:
        events = client.get("/v1/events", params={"limit": 100}).json()["events"]
        body = client.get("/v1/places").json()

    assert all("name" not in e and e["headline"] == e["title"] for e in events)
    refs = [i for p in body["places"] for i in p["incidents"]] + body["unplaced_incidents"]
    by_id = {e["id"]: e["headline"] for e in events}
    assert refs and all(i["name"] == by_id[i["id"]] for i in refs)


def test_a_fixed_test_clock_is_honoured_only_in_the_test_environment(
    log, database_url, monkeypatch
):
    # The browser suite pins the log's clock so its dates never drift out of the window.
    monkeypatch.setenv("TEST_NOW", "2026-11-23T08:00:00Z")
    monkeypatch.setenv("ENVIRONMENT", "test")
    with TestClient(create_app(database_url=database_url)) as client:
        pinned = client.get("/v1/days", params={"days": 7}).json()["days"]
    monkeypatch.setenv("ENVIRONMENT", "development")
    with TestClient(create_app(database_url=database_url)) as client:
        ignored = client.get("/v1/days", params={"days": 7}).json()["days"]

    assert pinned[-1]["date"] == "2026-11-23"
    assert ignored[-1]["date"] != "2026-11-23"


# --- only organisations actually hit (#21) ----------------------------------------------------

HIT_FETCH = datetime(2026, 11, 28, 19, 54, 32, tzinfo=UTC)


@pytest.fixture
def mixed(conn):
    """Real samples (#21): a month of Microsoft and CISA KEV flaws, the misnamed stories, and
    BleepingComputer's capture. Of these, the 1Password breach and (since #22, its excerpt
    saying hackers breached the app) myColorado are organisations hit."""
    ingest(
        conn,
        by_id("msrc-update-guide"),
        real_sample("msrc-month-2026-11.xml"),
        fetched_at=HIT_FETCH,
        ratings=msrc.parse_ratings(real_sample("msrc-month-2026-11-sug.json")),
    )
    ingest(
        conn, by_id("cisa-kev"), real_sample("cisa-kev-month-2026-11.json"), fetched_at=HIT_FETCH
    )
    for source_id in ("bleepingcomputer", "securityaffairs", "securityweek"):
        ingest(
            conn, by_id(source_id), real_sample(f"{source_id}-misnamed.xml"), fetched_at=HIT_FETCH
        )
    ingest(
        conn, by_id("bleepingcomputer"), real_sample("bleepingcomputer.xml"), fetched_at=HIT_FETCH
    )


def test_the_globe_counts_only_organisations_actually_hit_and_says_so(mixed, database_url):
    with client_at(database_url, HIT_FETCH) as client:
        body = client.get("/v1/places", params={"days": 30}).json()
    named = [i["name"] for p in body["places"] for i in p["incidents"]] + [
        i["name"] for i in body["unplaced_incidents"]
    ]
    # Windows, Office or PAN-OS flaws are not their makers being hit; Q-Dir and the Air Force
    # stories name no organisation as breached.
    assert sorted(named) == [
        "100,000 Potentially Impacted by Colorado Data Breach",
        "1Password customer data stolen after employee GitHub account breach",
    ]
    assert body["total"] == 2
    assert body["rule"] == HIT_RULE


def test_the_calendar_counts_only_organisations_actually_hit_and_says_so(mixed, database_url):
    with client_at(database_url, HIT_FETCH) as client:
        body = client.get("/v1/days", params={"days": 30}).json()
    assert sum(d["count"] for d in body["days"]) == 2
    assert sorted(i["name"] for d in body["days"] for i in d["incidents"]) == [
        "100,000 Potentially Impacted by Colorado Data Breach",
        "1Password customer data stolen after employee GitHub account breach",
    ]
    assert body["rule"] == HIT_RULE


def test_the_globe_the_calendar_and_hit_counts_count_the_same_incidents(mixed, database_url):
    # #22: one set (storage.hit_incidents) and one window (widgets.period) for every figure.
    with client_at(database_url, HIT_FETCH) as client:
        places = client.get("/v1/places", params={"days": 30}).json()
        days = client.get("/v1/days", params={"days": 30}).json()
        hits = client.get("/v1/widgets/hit-counts", params={"days": 30}).json()

    globe = {i["id"] for p in places["places"] for i in p["incidents"]} | {
        i["id"] for i in places["unplaced_incidents"]
    }
    calendar = {i["id"] for d in days["days"] for i in d["incidents"]}
    counted = {i for d in hits["days"] for i in d["incidents"]}
    assert globe == calendar == counted
    assert places["total"] == sum(p["count"] for p in places["places"]) + places["unplaced"]
    assert (places["since"], places["until"]) == (hits["since"], hits["until"])
