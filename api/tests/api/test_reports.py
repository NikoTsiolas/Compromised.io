"""HTTP API seam for a reader's report of a problem with an incident (#23): the incident page's
actions menu sends one. A report names the event, one of a fixed set of reasons and an optional
short note; it is stored for the team to review, and nothing about the reader is kept."""

from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient

from compromised.api import create_app
from compromised.pipeline import ingest
from tests.samples import real_sample, sample_source

FETCHED_AT = datetime(2026, 11, 26, 14, 54, 7, tzinfo=UTC)


@pytest.fixture
def api(database_url):
    with TestClient(create_app(database_url=database_url)) as test_client:
        yield test_client


def some_event(conn, api) -> int:
    ingest(
        conn,
        sample_source("bleepingcomputer"),
        real_sample("bleepingcomputer.xml"),
        fetched_at=FETCHED_AT,
    )
    return api.get("/v1/events", params={"limit": 1}).json()["events"][0]["id"]


def test_a_report_is_stored_with_its_event_reason_and_note(conn, api):
    event = some_event(conn, api)

    response = api.post(
        "/v1/reports",
        json={"event_id": event, "reason": "wrong_organisation", "note": "It was a supplier."},
    )

    assert response.status_code == 201
    assert response.headers["cache-control"] == "no-store"
    row = conn.execute("select event_id, reason, note from reports").fetchone()
    assert row == (event, "wrong_organisation", "It was a supplier.")


def test_a_report_without_a_note_is_stored_too(conn, api):
    event = some_event(conn, api)

    assert (
        api.post("/v1/reports", json={"event_id": event, "reason": "duplicate"}).status_code == 201
    )
    assert conn.execute("select note from reports").fetchone() == (None,)


@pytest.mark.parametrize(
    "body",
    [
        {"event_id": 1, "reason": "spam"},
        {"event_id": 1, "reason": "duplicate", "note": "x" * 501},
        {"reason": "duplicate"},
        {"event_id": "1; drop table reports", "reason": "duplicate"},
    ],
)
def test_a_malformed_report_is_refused_and_nothing_is_stored(conn, api, body):
    some_event(conn, api)

    assert api.post("/v1/reports", json=body).status_code == 422
    assert conn.execute("select count(*) from reports").fetchone() == (0,)


def test_a_report_about_an_unknown_event_is_refused(conn, api):
    some_event(conn, api)

    assert (
        api.post("/v1/reports", json={"event_id": 999999999, "reason": "duplicate"}).status_code
        == 404
    )
    assert conn.execute("select count(*) from reports").fetchone() == (0,)
