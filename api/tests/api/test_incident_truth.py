"""HTTP API seam (#22): every event states its headline, event type, whether it is an incident and
its roles with their evidence; counts of organisations hit reconcile with their parts; the
monthly chart states its date basis.

Real samples: records from the hand-reviewed set (fixtures/real/hand-reviewed.json).
"""

from datetime import UTC, date, datetime

from fastapi.testclient import TestClient

from compromised.api import create_app
from compromised.pipeline import scope
from tests.pipeline.test_incident_truth import COLLEGE_BOARD, OKTA, OPENAI_CISCO, store

NOW = datetime(2026, 11, 28, 20, 0, tzinfo=UTC)
VICTIM_STORIES = [
    COLLEGE_BOARD,
    "Japan’s education ministry discloses breach of government procurement system",
    "FIFA Says It Has Been Victim of a Cyberattack Accessing ‘Personal and Business Information’",
    "1Password Breach Exposes Customer Data, Internal Source Code",
    "Hex Package Manager Warns of Potential Data Breach",
    "pCloud confirms password manager hack after suspicious login alerts",
]


def client(database_url) -> TestClient:
    return TestClient(create_app(database_url=database_url, clock=lambda: NOW))


def by_headline(api, headline):
    events = api.get("/v1/events", params={"limit": 100, "tab": "all"}).json()["events"]
    events += api.get("/v1/events", params={"limit": 100, "tab": "research"}).json()["events"]
    [found] = [e for e in events if headline in {s["headline"] for s in e["sources"]}]
    return api.get(f"/v1/events/{found['id']}").json()


def test_an_event_states_its_headline_type_and_roles_with_their_evidence(conn, database_url):
    store(conn, OKTA, COLLEGE_BOARD)

    with client(database_url) as api:
        okta = by_headline(api, OKTA)
        breach = by_headline(api, COLLEGE_BOARD)

    # The headline is the publisher's own, never "<organisation> <category>".
    assert okta["headline"] == OKTA == okta["title"]
    assert (okta["event_type"], okta["event_type_label"], okta["is_incident"]) == (
        "research",
        "Research",
        False,
    )
    assert okta["roles"]["victims"] == []
    assert okta["roles"]["reporters"] == [
        {
            "name": "Okta",
            "key": "okta",
            "record_id": okta["sources"][0]["record_id"],
            "publisher": "The Hacker News",
            "evidence": "Okta Links",
            "field": None,
        }
    ]
    assert okta["organization_hit"] is False

    assert (breach["event_type"], breach["is_incident"]) == ("breach", True)
    [victim] = breach["roles"]["victims"]
    assert (victim["name"], victim["evidence"], victim["publisher"]) == (
        "College Board",
        "College Board confirms data breach",
        "BleepingComputer",
    )
    assert breach["organization_hit"] is True


def test_an_announcement_is_listed_in_no_incident_view(conn, database_url):
    store(conn, OPENAI_CISCO)

    with client(database_url) as api:
        for tab in ("all", "breaches", "ransomware", "under-attack", "update-now", "research"):
            listed = api.get("/v1/events", params={"tab": tab}).json()["events"]
            assert listed == [], tab


def test_counts_of_organisations_hit_reconcile_with_their_parts(conn, database_url):
    store(conn, OKTA, OPENAI_CISCO, *VICTIM_STORIES)

    with client(database_url) as api:
        counts = api.get("/v1/widgets/hit-counts", params={"days": 30}).json()
        companies = api.get("/v1/widgets/most-reported").json()

    # 30 whole UTC days ending today, the same window for every figure.
    assert (counts["since"], counts["until"]) == ("2026-10-30T00:00:00Z", "2026-11-29T00:00:00Z")
    assert (companies["since"], companies["until"]) == (counts["since"], counts["until"])
    assert len(counts["days"]) == 30
    assert counts["days"][-1]["date"] == date(2026, 11, 28).isoformat()
    # The total is the sum of its days, and the incidents it counts are those listed.
    assert counts["total"] == sum(d["count"] for d in counts["days"]) == len(VICTIM_STORIES)
    assert counts["total"] == len({i for d in counts["days"] for i in d["incidents"]})
    # Research (Okta) and an announcement (OpenAI and Cisco) are never counted.
    assert {c["name"] for c in companies["items"]} <= {
        "College Board",
        "Japan's education ministry",
        "FIFA",
        "1Password",
        "Hex",
        "pCloud",
    }
    assert companies["rule"] == counts["rule"] == scope.HIT_RULE


def test_the_monthly_chart_states_its_date_basis(conn, database_url):
    with client(database_url) as api:
        body = api.get("/v1/widgets/exploited-by-month").json()

    assert body["date_basis"] == "cisa_date_added"
    assert body["date_basis_label"] == (
        "Counted by the date CISA added each flaw to its Known Exploited Vulnerabilities"
        " catalog, not the date exploitation began."
    )
