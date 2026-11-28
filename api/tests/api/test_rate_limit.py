"""HTTP API seam: per-client rate limiting (#14).

Each client has a budget of requests per minute that refills steadily; the lookup has its own,
smaller budget. Past it, a request is answered 429 with Retry-After and never reaches the
database. The clock is injected, so no test waits or depends on the wall clock.
"""

import pytest
from fastapi.testclient import TestClient

from compromised.api import create_app
from compromised.ratelimit import Budgets


class Clock:
    def __init__(self):
        self.now = 1000.0

    def __call__(self) -> float:
        return self.now


@pytest.fixture
def clock():
    return Clock()


def make_client(database_url, clock, **settings):
    budgets = Budgets(
        per_minute=settings.pop("per_minute", 6),
        lookup_per_minute=settings.pop("lookup_per_minute", 2),
        web_per_minute=settings.pop("web_per_minute", 100),
    )
    return TestClient(
        create_app(database_url=database_url, budgets=budgets, monotonic=clock, **settings)
    )


@pytest.fixture
def client(conn, database_url, clock):
    with make_client(database_url, clock) as test_client:
        yield test_client


def test_a_client_over_its_budget_is_refused_with_429_and_retry_after(client):
    statuses = [client.get("/v1/tabs").status_code for _ in range(7)]

    assert statuses == [200] * 6 + [429]
    refused = client.get("/v1/tabs")
    assert refused.status_code == 429
    assert int(refused.headers["retry-after"]) >= 1
    assert refused.headers["cache-control"] == "no-store"
    assert refused.json() == {"detail": "Too many requests. Please wait a moment and try again."}


def test_the_budget_refills_steadily(client, clock):
    for _ in range(6):
        client.get("/v1/tabs")
    assert client.get("/v1/tabs").status_code == 429

    clock.now += 10  # 6 a minute: one request back every 10 seconds
    assert client.get("/v1/tabs").status_code == 200
    assert client.get("/v1/tabs").status_code == 429


def test_the_lookup_has_its_own_smaller_budget(client):
    body = {"names": ["Microsoft"]}
    statuses = [client.post("/v1/lookup", json=body).status_code for _ in range(3)]

    assert statuses == [200, 200, 429]
    assert client.post("/v1/lookup", json=body).headers["cache-control"] == "no-store"
    assert client.get("/v1/tabs").status_code == 200  # the rest of the API is unaffected


def test_the_health_check_is_never_limited(client):
    assert {client.get("/healthz").status_code for _ in range(20)} == {200}


def test_forwarded_headers_are_ignored_unless_configured(client):
    # Without TRUSTED_PROXY_HEADER, a client cannot pose as many by writing the header.
    statuses = [
        client.get(
            "/v1/tabs",
            headers={"X-Forwarded-For": f"203.0.113.{i}", "X-Real-IP": f"198.51.100.{i}"},
        ).status_code
        for i in range(7)
    ]
    assert statuses[-1] == 429


def test_behind_the_configured_proxy_each_client_address_has_its_own_budget(
    conn, database_url, clock, monkeypatch
):
    monkeypatch.setenv("TRUSTED_PROXY_HEADER", "X-Real-IP")
    with make_client(database_url, clock) as client:
        first = [client.get("/v1/tabs", headers={"X-Real-IP": "203.0.113.7"}) for _ in range(7)]
        other = client.get("/v1/tabs", headers={"X-Real-IP": "203.0.113.8"})

    assert [r.status_code for r in first][-1] == 429
    assert other.status_code == 200


def test_ipv6_clients_are_grouped_by_their_64_block(conn, database_url, clock, monkeypatch):
    monkeypatch.setenv("TRUSTED_PROXY_HEADER", "X-Real-IP")
    with make_client(database_url, clock) as client:
        statuses = [
            client.get("/v1/tabs", headers={"X-Real-IP": f"2001:db8:1:2::{i:x}"}).status_code
            for i in range(7)
        ]

    assert statuses[-1] == 429


def test_with_x_forwarded_for_configured_only_the_proxys_own_entry_counts(
    conn, database_url, clock, monkeypatch
):
    monkeypatch.setenv("TRUSTED_PROXY_HEADER", "X-Forwarded-For")
    with make_client(database_url, clock) as client:
        statuses = [
            client.get(
                "/v1/tabs", headers={"X-Forwarded-For": f"10.9.9.{i}, 203.0.113.7"}
            ).status_code
            for i in range(7)
        ]

    assert statuses[-1] == 429


def test_the_web_server_can_name_the_reader_it_acts_for(conn, database_url, clock, monkeypatch):
    monkeypatch.setenv("WEB_SERVER_TOKEN", "s3cret-for-tests")
    web = {"X-Compromised-Web": "s3cret-for-tests"}
    with make_client(database_url, clock) as client:
        reader_a = [
            client.post(
                "/v1/lookup",
                json={"names": ["Microsoft"]},
                headers={**web, "X-Compromised-Client": "203.0.113.7"},
            ).status_code
            for _ in range(3)
        ]
        reader_b = client.post(
            "/v1/lookup",
            json={"names": ["Microsoft"]},
            headers={**web, "X-Compromised-Client": "203.0.113.8"},
        ).status_code
        # Page renders that name no reader share the web server's larger budget.
        renders = {client.get("/v1/tabs", headers=web).status_code for _ in range(50)}

    assert reader_a == [200, 200, 429]
    assert reader_b == 200
    assert renders == {200}


def test_without_the_right_secret_the_web_headers_are_ignored(
    conn, database_url, clock, monkeypatch
):
    monkeypatch.setenv("WEB_SERVER_TOKEN", "s3cret-for-tests")
    with make_client(database_url, clock) as client:
        statuses = [
            client.get(
                "/v1/tabs",
                headers={"X-Compromised-Web": "guess", "X-Compromised-Client": f"203.0.113.{i}"},
            ).status_code
            for i in range(7)
        ]

    assert statuses[-1] == 429


def test_a_refusal_logs_no_client_address(conn, database_url, clock, monkeypatch, caplog):
    monkeypatch.setenv("TRUSTED_PROXY_HEADER", "X-Real-IP")
    with make_client(database_url, clock) as client:
        for _ in range(7):
            client.get("/v1/tabs", headers={"X-Real-IP": "203.0.113.77"})

    assert "rate limited" in caplog.text
    assert "203.0.113.77" not in caplog.text
    assert not any("203.0.113.77" in str(vars(r)) for r in caplog.records)
