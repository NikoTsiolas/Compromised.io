"""HTTP API seam for the homepage widgets' figures (#15). Expected values were counted by hand
from the fixtures (see tests/pipeline/test_widget_data.py for the reasoning behind each)."""

from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient

from compromised.api import create_app
from compromised.pipeline import ingest, msrc, scope
from compromised.sources import by_id
from tests.samples import real_sample, synthetic_sample

CATALOG_FETCH = datetime(2026, 6, 15, 12, 0, tzinfo=UTC)
FEED_FETCH = datetime(2026, 11, 26, 14, 54, 7, tzinfo=UTC)


def client_at(database_url, now: datetime) -> TestClient:
    return TestClient(create_app(database_url=database_url, clock=lambda: now))


@pytest.fixture
def kev(conn):
    ingest(conn, by_id("cisa-kev"), synthetic_sample("kev-history.json"), fetched_at=CATALOG_FETCH)


def test_exploited_by_month_before_any_catalog_is_empty(conn, database_url):
    with client_at(database_url, CATALOG_FETCH) as client:
        response = client.get("/v1/widgets/exploited-by-month")

    assert response.status_code == 200
    assert response.json()["months"] == []
    assert response.json()["catalog"] is None


def test_exploited_by_month_gives_twelve_months_with_the_spike_and_its_notable_entries(
    kev, database_url
):
    with client_at(database_url, CATALOG_FETCH) as client:
        response = client.get("/v1/widgets/exploited-by-month")

    assert response.status_code == 200
    assert response.headers["cache-control"] == "public, max-age=300"
    body = response.json()
    assert [(m["month"], m["count"], m["spike"]) for m in body["months"]] == [
        ("2025-07", 0, False),
        ("2025-08", 0, False),
        ("2025-09", 0, False),
        ("2025-10", 0, False),
        ("2025-11", 0, False),
        ("2025-12", 0, False),
        ("2026-01", 2, False),
        ("2026-02", 1, False),
        ("2026-03", 6, True),
        ("2026-04", 2, False),
        ("2026-05", 0, False),
        ("2026-06", 1, False),
    ]
    march = body["months"][8]
    assert march["notable"][0] == {
        "cve": "CVE-0000-0306",
        "title": "Use-After-Free Vulnerability",
        "name": "Microsoft Windows Use-After-Free Vulnerability",
        "organization": "Windows",
        "people_use": True,
        "ransomware": True,
    }
    assert [n["cve"] for n in march["notable"]] == [
        "CVE-0000-0306",
        "CVE-0000-0305",
        "CVE-0000-0303",
    ]
    assert body["spike_rule"].startswith("A month is a spike when its count is at least one")
    assert body["catalog"] == {
        "version": "0000.06.03",
        "declared_count": 13,
        "entries": 13,
        "fetched_at": "2026-06-15T12:00:00Z",
    }


def test_exploited_by_month_takes_a_number_of_months_within_bounds(kev, database_url):
    with client_at(database_url, CATALOG_FETCH) as client:
        longer = client.get("/v1/widgets/exploited-by-month", params={"months": 20})
        too_many = client.get("/v1/widgets/exploited-by-month", params={"months": 61})
        too_few = client.get("/v1/widgets/exploited-by-month", params={"months": 0})

    assert [m["month"] for m in longer.json()["months"]][:1] == ["2024-11"]
    assert sum(m["count"] for m in longer.json()["months"]) == 13
    assert too_many.status_code == 422
    assert too_few.status_code == 422


def test_recently_exploited_lists_flaws_in_products_people_use_newest_first(kev, database_url):
    with client_at(database_url, CATALOG_FETCH) as client:
        response = client.get("/v1/widgets/recently-exploited")

    assert response.status_code == 200
    assert response.headers["cache-control"] == "public, max-age=300"
    assert response.json()["items"] == [
        {
            "cve": "CVE-0000-0601",
            "product": "Firefox",
            "logo_key": "firefox",
            "domain": "firefox.com",
            "added_on": "2026-06-03",
        },
        {
            "cve": "CVE-0000-0306",
            "product": "Windows",
            "logo_key": "windows",
            "domain": "windows.com",
            "added_on": "2026-03-24",
        },
        {
            "cve": "CVE-0000-0303",
            "product": "iOS",
            "logo_key": "ios",
            # iOS has no icon of its own at Brandfetch: it wears its maker's (2026-12-04).
            "domain": "apple.com",
            "added_on": "2026-03-12",
        },
        {
            "cve": "CVE-0000-0302",
            "product": "Chrome",
            "logo_key": "chrome",
            "domain": "chrome.com",
            "added_on": "2026-03-05",
        },
        {
            # Office, from Microsoft, is "Microsoft Office" (named with its maker since the
            # 2026-12-02 audit), a product people use.
            "cve": "CVE-0000-0101",
            "product": "Microsoft Office",
            "logo_key": "microsoft-office",
            "domain": "microsoft.com",
            "added_on": "2026-01-08",
        },
    ]


def test_recently_exploited_is_empty_before_any_catalog(conn, database_url):
    with client_at(database_url, CATALOG_FETCH) as client:
        assert client.get("/v1/widgets/recently-exploited").json() == {"items": []}


def test_most_reported_counts_reported_events_and_leaves_out_attacker_claims(conn, database_url):
    for source_id in ("bleepingcomputer", "securityaffairs", "ransomware-live"):
        ingest(conn, by_id(source_id), real_sample(f"{source_id}.xml"), fetched_at=FEED_FETCH)
    ingest(
        conn,
        by_id("bleepingcomputer"),
        synthetic_sample("most-reported.xml"),
        fetched_at=FEED_FETCH,
    )

    with client_at(database_url, datetime(2026, 11, 27, 12, 0, tzinfo=UTC)) as client:
        response = client.get("/v1/widgets/most-reported")

    assert response.status_code == 200
    assert response.headers["cache-control"] == "public, max-age=60"
    body = response.json()
    assert body["window_days"] == 30
    # The three Ransomware.live claims in the real sample were reported by no one else.
    assert [(o["name"], o["count"]) for o in body["items"]] == [
        ("Contoso Pharmacy", 2),
        ("Flight Centre", 1),
        ("1Password", 1),
    ]
    assert body["items"][2] == {
        "name": "1Password",
        "key": "1password",
        "logo_key": "1password",
        "domain": "1password.com",
        "count": 1,
    }


def test_most_reported_is_empty_with_no_events(conn, database_url):
    with client_at(database_url, FEED_FETCH) as client:
        body = client.get("/v1/widgets/most-reported").json()
        assert (body["window_days"], body["items"]) == (30, [])


def test_most_reported_counts_only_organisations_actually_hit(conn, database_url):
    # Real samples (#21): a month of Microsoft and CISA KEV flaws, the four misnamed stories,
    # and BleepingComputer's capture (the 1Password breach, a Palo Alto flaw exploited, malware).
    fetched = datetime(2026, 11, 28, 19, 54, 32, tzinfo=UTC)
    ingest(
        conn,
        by_id("msrc-update-guide"),
        real_sample("msrc-month-2026-11.xml"),
        fetched_at=fetched,
        ratings=msrc.parse_ratings(real_sample("msrc-month-2026-11-sug.json")),
    )
    ingest(conn, by_id("cisa-kev"), real_sample("cisa-kev-month-2026-11.json"), fetched_at=fetched)
    for source_id in ("bleepingcomputer", "securityaffairs", "securityweek"):
        ingest(conn, by_id(source_id), real_sample(f"{source_id}-misnamed.xml"), fetched_at=fetched)
    ingest(conn, by_id("bleepingcomputer"), real_sample("bleepingcomputer.xml"), fetched_at=fetched)

    with client_at(database_url, fetched) as client:
        body = client.get("/v1/widgets/most-reported").json()

    # Flaws in Windows, Office, Mitel MiCollab or PAN-OS are not those companies being hit; the
    # Q-Dir and Air Force stories name no organisation as breached. Since #22 the Colorado story
    # counts under myColorado, the app its excerpt says hackers breached ("Hackers breached the
    # ... application myColorado"); the state of Colorado still never counts.
    assert [(i["name"], i["count"]) for i in body["items"]] == [("myColorado", 1), ("1Password", 1)]
    assert body["rule"] == scope.HIT_RULE
    assert "merely mentioned are not counted" in body["rule"]


def test_most_reported_takes_the_period_of_the_page_7_30_or_90_days(conn, database_url):
    # The incident log's sidebar (#18) switches between the same periods as its globe.
    ingest(
        conn,
        by_id("bleepingcomputer"),
        synthetic_sample("most-reported.xml"),
        fetched_at=FEED_FETCH,
    )
    later = datetime(2027, 1, 15, 12, 0, tzinfo=UTC)  # about seven weeks after the samples

    with client_at(database_url, later) as client:
        thirty = client.get("/v1/widgets/most-reported?days=30").json()
        ninety = client.get("/v1/widgets/most-reported?days=90").json()
        odd = client.get("/v1/widgets/most-reported?days=12")

    assert (thirty["window_days"], thirty["items"]) == (30, [])
    assert ninety["window_days"] == 90
    assert [o["name"] for o in ninety["items"]][:1] == ["Contoso Pharmacy"]
    assert odd.status_code == 422
