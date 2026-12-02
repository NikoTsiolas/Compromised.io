"""HTTP API seam and worker: structured logs (#14).

Every line the API and the worker write is one JSON object. No line carries the Anthropic API
key, the web server token, the database password, or anything a reader typed (search words,
lookup names), whatever the request and even when something fails.
"""

import io
import json
import logging

import pytest
from fastapi.testclient import TestClient

from compromised import logs
from compromised.api import create_app
from compromised.ratelimit import Budgets

API_KEY = "sk-ant-api03-TESTKEYdoNotUse0123456789abcdefABCDEF"
TOKEN = "web-token-for-tests-6f1d2c"
DB_PASSWORD = "Pg-pa55word-for-tests"
TYPED = "Zq-reader-typed-7781"


@pytest.fixture
def captured(monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", API_KEY)
    monkeypatch.setenv("WEB_SERVER_TOKEN", TOKEN)
    stream = io.StringIO()
    root = logging.getLogger()
    saved = (root.handlers[:], root.level)
    logs.configure(stream=stream)
    yield stream
    root.handlers[:], _ = saved
    root.setLevel(saved[1])


def lines(stream: io.StringIO) -> list[dict]:
    return [json.loads(line) for line in stream.getvalue().splitlines() if line.strip()]


def test_api_requests_are_logged_as_json_without_what_the_reader_typed(
    conn, database_url, captured
):
    app = create_app(database_url=database_url, budgets=Budgets(per_minute=2))
    with TestClient(app) as client:
        client.get(f"/v1/search?q={TYPED}")
        client.post("/v1/lookup", json={"names": [TYPED]})
        client.post("/v1/lookup", json={"names": [TYPED * 9]})  # refused: too long
        client.get("/v1/events/1")
        client.get(f"/v1/search?q={TYPED}")  # refused: rate limited

    records = lines(captured)
    requests = [r for r in records if r["message"] == "request"]
    assert [(r["method"], r["path"], r["status"]) for r in requests] == [
        ("GET", "/v1/search", 200),
        ("POST", "/v1/lookup", 200),
        ("POST", "/v1/lookup", 422),
        ("GET", "/v1/events/{event_id}", 404),
        ("GET", "/v1/search", 429),
    ]
    assert all({"time", "level", "logger", "duration_ms"} <= r.keys() for r in requests)
    text = captured.getvalue()
    assert TYPED not in text
    assert TOKEN not in text


def test_a_failure_inside_a_request_logs_its_type_and_place_but_not_its_message(
    conn, database_url, captured
):
    app = create_app(database_url=database_url)

    @app.get("/v1/boom")
    def boom(q: str):
        raise ValueError(f"could not handle {q}")

    with TestClient(app, raise_server_exceptions=False) as client:
        assert client.get(f"/v1/boom?q={TYPED}").status_code == 500

    text = captured.getvalue()
    assert TYPED not in text
    failure = next(r for r in lines(captured) if "exception" in r)
    assert failure["exception"]["type"] == "ValueError"
    assert "test_logs.py" in failure["exception"]["where"]


def test_secrets_never_reach_a_log_line_even_when_code_logs_them(captured, monkeypatch):
    database_url = f"postgresql://compromised:{DB_PASSWORD}@db.internal:5432/railway"
    monkeypatch.setenv("DATABASE_URL", database_url)
    logs.configure(stream=captured)
    log = logging.getLogger("compromised.worker")

    log.info("connecting", extra={"database_url": database_url})
    log.warning(f"enrichment failed with key {API_KEY}")
    log.warning("source failed", extra={"error": f"auth header {TOKEN} rejected"})
    try:
        raise RuntimeError(f"cannot connect to {database_url}")
    except RuntimeError:
        log.exception("pass failed")

    text = captured.getvalue()
    for secret in (API_KEY, TOKEN, DB_PASSWORD):
        assert secret not in text
    assert all(isinstance(r, dict) for r in lines(captured))
    assert "[redacted]" in text


def test_the_worker_keeps_its_own_fields_and_error_messages(captured):
    logging.getLogger("compromised.worker").warning(
        "source failed", extra={"source": "darkreading", "error": "HTTP 503"}
    )

    (record,) = lines(captured)
    assert record["level"] == "warning"
    assert record["logger"] == "compromised.worker"
    assert (record["source"], record["error"]) == ("darkreading", "HTTP 503")


# --- accounts (#24) -----------------------------------------------------------------------------

ADDRESS = "zq-log-marker-5521@example.com"
SERVICE = "Zq Marker Bank 7781"
RESEND_KEY = "re_TESTKEYdoNotUse0123456789abcdef"


def test_no_address_token_or_service_name_reaches_a_log_line(
    conn, database_url, captured, tmp_path, monkeypatch
):
    from tests.api.accounts import Browser, Clock, link_token, new_binding

    monkeypatch.setenv("MAIL_PROVIDER", "sink")
    monkeypatch.setenv("MAIL_SINK_DIR", str(tmp_path))
    monkeypatch.setenv("SITE_URL", "https://compromised.example")
    clock = Clock()
    app = create_app(
        database_url=database_url,
        clock=clock,
        budgets=Budgets(per_minute=100_000, sign_in_per_hour=100_000),
    )
    web = {"x-compromised-web": TOKEN}
    with TestClient(app, headers=web) as client:
        browser = Browser(binding=new_binding())
        client.post("/v1/auth/links", json={"email": ADDRESS, "binding": browser.binding})
        client.post("/v1/auth/links", json={"email": ADDRESS + "x@", "binding": browser.binding})
        message = json.loads(next(tmp_path.glob("*.json")).read_text())
        token = link_token(message)
        client.post("/v1/auth/sessions", json={"token": token[:-1], "binding": browser.binding})
        client.post("/v1/auth/sessions", json={"token": token, "binding": "other" * 10})
        client.post(
            "/v1/auth/sessions",
            json={"token": token, "binding": "other" * 10, "email": "wrong-" + ADDRESS},
        )
        opened = client.post("/v1/auth/sessions", json={"token": token, "binding": browser.binding})
        session = opened.json()["session"]
        headers = {"x-compromised-session": session}
        csrf = client.get("/v1/account", headers=headers).json()["csrf_token"]
        headers["x-compromised-csrf"] = csrf
        client.post("/v1/account/services", json={"name": SERVICE}, headers=headers)
        client.post("/v1/account/services", json={"name": SERVICE * 9}, headers=headers)
        client.post("/v1/account/services/import", json={"names": [SERVICE]}, headers=headers)
        client.get("/v1/account/feed", headers=headers)
        client.get("/v1/account/export", headers=headers)
        client.delete("/v1/account", headers=headers)

    text = captured.getvalue()
    paths = {r.get("path") for r in lines(captured) if r["message"] == "request"}
    assert {"/v1/auth/links", "/v1/auth/sessions", "/v1/account/services"} <= paths
    for secret in (ADDRESS, "example.com", token, session, csrf, SERVICE, browser.binding):
        assert secret not in text


def test_an_address_or_resend_key_that_slips_into_a_message_is_redacted(captured, monkeypatch):
    monkeypatch.setenv("RESEND_API_KEY", RESEND_KEY)
    logs.configure(stream=captured)
    log = logging.getLogger("compromised.worker")

    log.warning(f"provider said: invalid recipient {ADDRESS}")
    log.warning("send failed", extra={"error": f"key {RESEND_KEY} and Ünïcode@bücher.example"})
    try:
        raise RuntimeError(f"could not mail {ADDRESS}")
    except RuntimeError:
        log.exception("send failed")

    text = captured.getvalue()
    assert ADDRESS not in text and RESEND_KEY not in text and "bücher" not in text
    assert "[email]" in text
