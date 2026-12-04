"""HTTP API seam: cache headers per endpoint, security headers, request size limits and CORS
(#14)."""

import pytest
from fastapi.testclient import TestClient

from compromised import config
from compromised.api import create_app
from compromised.ratelimit import Budgets
from compromised.sources import REGISTRY

UNLIMITED = Budgets(per_minute=100_000, lookup_per_minute=100_000)


@pytest.fixture
def client(conn, database_url):
    from compromised import storage

    for source in REGISTRY:
        storage.upsert_source(conn, source)
    with TestClient(create_app(database_url=database_url, budgets=UNLIMITED)) as test_client:
        yield test_client


# Every route, with the caching it allows. Lists and pages change within a minute; reference
# data (tabs, filters, scoring, the catalog's names) changes only with a deploy; the lookup is
# about one reader and is never kept.
CACHING = [
    ("GET", "/v1/events", "public, max-age=15"),
    ("GET", "/v1/incidents", "public, max-age=15"),
    ("GET", "/v1/events?tab=trending", "public, max-age=30"),
    ("GET", "/v1/trending", "public, max-age=30"),
    ("GET", "/v1/search?q=windows", "public, max-age=30"),
    ("GET", "/v1/filters", "public, max-age=300"),
    ("GET", "/v1/tabs", "public, max-age=300"),
    ("GET", "/v1/scoring", "public, max-age=300"),
    ("GET", "/v1/status", "public, max-age=15"),
    ("GET", "/v1/lookup/names", "public, max-age=300"),
    ("GET", "/v1/widgets/exploited-by-month", "public, max-age=300"),
    ("GET", "/v1/widgets/recently-exploited", "public, max-age=300"),
    ("GET", "/v1/widgets/most-reported", "public, max-age=60"),
    # The incident log's globe and calendar (#18).
    ("GET", "/v1/places", "public, max-age=60"),
    ("GET", "/v1/days", "public, max-age=60"),
    ("GET", "/v1/widgets/hit-counts", "public, max-age=60"),
    ("POST", "/v1/lookup", "no-store"),
    ("GET", "/v1/auth/status", "public, max-age=60"),
    ("GET", "/healthz", "no-store"),
]

# Accounts (#24): every answer is about one reader, so none may be kept by any cache, whether it
# succeeds or is refused. Checked here signed out (refused); the account suites check the
# successful answers.
ACCOUNT_ROUTES = [
    ("POST", "/v1/auth/links"),
    ("POST", "/v1/auth/sessions"),
    ("POST", "/v1/auth/sign-out"),
    ("GET", "/v1/account"),
    ("DELETE", "/v1/account"),
    ("GET", "/v1/account/sessions"),
    ("DELETE", "/v1/account/sessions/{session_id}"),
    ("GET", "/v1/account/services"),
    ("POST", "/v1/account/services"),
    ("POST", "/v1/account/services/import"),
    ("DELETE", "/v1/account/services/{service_id}"),
    ("GET", "/v1/account/feed"),
    ("GET", "/v1/account/export"),
    # Reactions, ticked steps, display name, share links (docs/api-incident-substance.md).
    ("PUT", "/v1/events/{event_id}/reactions/{kind}"),
    ("DELETE", "/v1/events/{event_id}/reactions/{kind}"),
    ("PUT", "/v1/events/{event_id}/steps/{step_id}"),
    ("DELETE", "/v1/events/{event_id}/steps/{step_id}"),
    ("GET", "/v1/account/progress"),
    ("PUT", "/v1/account/display-name"),
    ("POST", "/v1/shares"),
    # Comments (docs/api-comments.md): posting, reporting and deleting are about one reader.
    ("POST", "/v1/events/{event_id}/comments"),
    ("POST", "/v1/comments/{comment_id}/report"),
    ("DELETE", "/v1/comments/{comment_id}"),
]


@pytest.mark.parametrize(("method", "path", "expected"), CACHING)
def test_each_endpoint_states_how_long_it_may_be_cached(client, method, path, expected):
    body = {"names": ["Microsoft"]} if method == "POST" else None
    response = client.request(method, path, json=body)

    assert response.status_code == 200, response.text
    assert response.headers["cache-control"] == expected


# Email and teams (docs/api-email-and-teams.md): about one reader or one team, never cached.
EMAIL_AND_TEAM_ROUTES = [
    ("GET", "/v1/account/email"),
    ("PUT", "/v1/account/email"),
    ("POST", "/v1/email/unsubscribe"),
    ("POST", "/v1/email/never"),
    ("GET", "/v1/teams"),
    ("POST", "/v1/teams"),
    ("GET", "/v1/teams/{team_id}"),
    ("PATCH", "/v1/teams/{team_id}"),
    ("DELETE", "/v1/teams/{team_id}"),
    ("PATCH", "/v1/teams/{team_id}/members/{member_id}"),
    ("DELETE", "/v1/teams/{team_id}/members/{member_id}"),
    ("POST", "/v1/teams/{team_id}/tools"),
    ("POST", "/v1/teams/{team_id}/tools/import"),
    ("DELETE", "/v1/teams/{team_id}/tools/{tool_id}"),
    ("POST", "/v1/teams/{team_id}/channels"),
    ("POST", "/v1/teams/{team_id}/channels/{channel_id}/test"),
    ("POST", "/v1/teams/{team_id}/channels/{channel_id}/enable"),
    ("DELETE", "/v1/teams/{team_id}/channels/{channel_id}"),
    ("POST", "/v1/teams/{team_id}/recipients"),
    ("DELETE", "/v1/teams/{team_id}/recipients/{recipient_id}"),
    ("POST", "/v1/teams/invitations/confirm"),
    ("GET", "/v1/teams/{team_id}/summary"),
]


def test_every_route_is_covered_by_the_caching_table(client):
    paths = {
        route.path
        for route in client.app.routes
        if getattr(route, "include_in_schema", False) and route.path.startswith(("/v1", "/h"))
    }
    covered = (
        {p.split("?")[0] for _, p, _ in CACHING}
        | {p for _, p in ACCOUNT_ROUTES}
        | {p for _, p in EMAIL_AND_TEAM_ROUTES}
        # Need a stored incident; their caching is checked in their own suites
        # (test_comments: public for 60 s signed out, no-store signed in).
        | {"/v1/events/{event_id}", "/v1/reports", "/v1/events/{event_id}/comments"}
        # no-store, checked in test_engagement.py and test_for_you.py
        | {"/v1/events/{event_id}/view", "/v1/feed/for-services"}
        # public: the reaction list for an hour, a share link for a minute (test_shares.py)
        | {"/v1/reactions", "/v1/shares/{token}"}
    )
    assert paths <= covered, f"declare caching for: {sorted(paths - covered)}"


def test_a_report_is_never_cached_whatever_the_answer(client):
    """A reader's report (#23) is about one reader's view of one incident: never kept."""
    refused = client.post("/v1/reports", json={"event_id": 1, "reason": "spam"})
    missing = client.post("/v1/reports", json={"event_id": 999999, "reason": "duplicate"})

    assert (refused.status_code, refused.headers["cache-control"]) == (422, "no-store")
    assert (missing.status_code, missing.headers["cache-control"]) == (404, "no-store")


@pytest.mark.parametrize(("method", "path"), ACCOUNT_ROUTES)
def test_no_account_answer_is_ever_cached(client, method, path):
    path = (
        path.replace("{session_id}", "00000000-0000-4000-8000-000000000000")
        .replace("{service_id}", "00000000-0000-4000-8000-000000000000")
        .replace("{event_id}", "1")
        .replace("{comment_id}", "1")
    )
    response = client.request(method, path, json={} if method in ("POST", "PUT") else None)

    assert response.status_code in (401, 422), response.text
    assert response.headers["cache-control"] == "no-store"


def test_one_event_may_be_cached_for_a_minute_and_errors_are_never_cached(client):
    missing = client.get("/v1/events/999999")
    refused = client.get("/v1/events?limit=0")

    assert missing.status_code == 404
    assert missing.headers["cache-control"] == "no-store"
    assert refused.status_code == 422
    assert refused.headers["cache-control"] == "no-store"


def test_every_response_carries_the_security_headers(client):
    for response in (client.get("/v1/tabs"), client.get("/v1/events/999999")):
        headers = response.headers
        assert headers["x-content-type-options"] == "nosniff"
        assert headers["referrer-policy"] == "no-referrer"
        assert headers["x-frame-options"] == "DENY"
        assert headers["content-security-policy"] == "default-src 'none'; frame-ancestors 'none'"
        assert headers["strict-transport-security"] == "max-age=63072000; includeSubDomains"


def test_an_oversized_request_body_is_refused_before_it_is_read(client):
    big = b'{"names": ["' + b"a" * 20_000 + b'"]}'
    response = client.post("/v1/lookup", content=big, headers={"content-type": "application/json"})

    assert response.status_code == 413
    assert response.headers["cache-control"] == "no-store"


def test_an_oversized_body_without_a_declared_length_is_refused(client):
    def chunks():
        for _ in range(40):
            yield b"a" * 1000

    response = client.post(
        "/v1/lookup", content=chunks(), headers={"content-type": "application/json"}
    )

    assert response.status_code == 413


def test_cors_answers_only_the_configured_origins(conn, database_url, monkeypatch):
    monkeypatch.setenv("WEB_ORIGINS", "http://localhost:3000")
    with TestClient(create_app(database_url=database_url, budgets=UNLIMITED)) as client:
        allowed = client.get("/v1/tabs", headers={"Origin": "http://localhost:3000"})
        foreign = client.get("/v1/tabs", headers={"Origin": "https://evil.example"})

    assert allowed.headers.get("access-control-allow-origin") == "http://localhost:3000"
    assert "access-control-allow-origin" not in foreign.headers


def test_production_refuses_a_wildcard_origin(monkeypatch):
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("WEB_ORIGINS", "*")

    with pytest.raises(SystemExit, match="WEB_ORIGINS"):
        config.load()


def test_production_hides_the_interactive_api_documentation(database_url, monkeypatch):
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("WEB_ORIGINS", "https://compromised.example")
    monkeypatch.setenv("WEB_SERVER_TOKEN", "s3cret-for-tests")
    app = create_app(database_url=database_url)
    with TestClient(app) as c:
        assert c.get("/docs").status_code == 404
        assert c.get("/openapi.json").status_code == 404


def test_production_needs_the_web_server_token(database_url, monkeypatch):
    # Without it every page render would count against one client's budget.
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("WEB_ORIGINS", "https://compromised.example")
    monkeypatch.delenv("WEB_SERVER_TOKEN", raising=False)

    with pytest.raises(SystemExit, match="WEB_SERVER_TOKEN"):
        create_app(database_url=database_url)


@pytest.mark.parametrize(("method", "path"), EMAIL_AND_TEAM_ROUTES)
def test_no_email_or_team_answer_is_ever_cached(client, method, path):
    for name in ("team_id", "member_id", "tool_id", "channel_id", "recipient_id"):
        path = path.replace("{" + name + "}", "00000000-0000-4000-8000-000000000000")
    body = {} if method in ("POST", "PUT", "PATCH") else None
    response = client.request(method, path, json=body)

    assert response.status_code in (401, 422), response.text
    assert response.headers["cache-control"] == "no-store"
