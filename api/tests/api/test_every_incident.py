"""HTTP API seam: GET /v1/incidents lists every stored incident, attacker claims included,
newest first, paged by the same cursor as the feed (2026-12-02: the Everything page)."""

from tests.pipeline.test_incident_substance import record, store


def claim(victim, hours):
    return record(
        "ransomware-live",
        f"Somegroup claims {victim} as a ransomware victim",
        "",
        hours=hours,
        victim=victim,
        group="Somegroup",
        group_key="somegroup",
        country="BE",
        attacker_claim=True,
    )


def test_every_incident_is_listed_newest_first_and_paged(api, conn):
    breach = store(conn, record("bleepingcomputer", "Acme Bank confirms data breach", "x"))
    claims = [store(conn, claim(f"Acme Clinic {n}", hours=n + 1)) for n in range(3)]
    research = store(
        conn, record("bleepingcomputer", "How to keep your passwords safe", "A guide.", hours=5)
    )
    placeholder = store(conn, claim("Company #286", hours=6))

    first = api.get("/v1/incidents", params={"limit": 2})
    assert first.status_code == 200
    page = first.json()
    assert [e["id"] for e in page["events"]] == [claims[2], claims[1]]
    assert page["next_cursor"]
    rest = api.get("/v1/incidents", params={"limit": 10, "cursor": page["next_cursor"]}).json()
    assert [e["id"] for e in rest["events"]] == [claims[0], breach]
    assert rest["next_cursor"] is None
    listed = {e["id"] for e in page["events"] + rest["events"]}
    assert research not in listed and placeholder not in listed
    # A claim says so: its trust status is "claimed" and its source is marked as a claim.
    assert page["events"][0]["sources"][0]["claim"] is True


def test_a_bad_cursor_is_refused(api):
    assert api.get("/v1/incidents", params={"cursor": "nonsense"}).status_code == 400
