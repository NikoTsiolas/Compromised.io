"""Helpers for the account suites (#24): a movable clock, the development mail sink read as an
inbox, and the web server's side of the sign-in flow (it holds the browser binding and the
session token, and forwards them to the API with the shared secret).

Every address is an obviously fake one at example.com.
"""

import json
import re
import secrets
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from compromised.api import create_app
from compromised.ratelimit import Budgets

WEB_TOKEN = "web-token-for-account-tests-91c2"
SITE = "https://compromised.example"
START = datetime(2026, 12, 1, 9, 0, tzinfo=UTC)
LINK = re.compile(re.escape(SITE) + r"/sign-in/link#token=([A-Za-z0-9_\-]+)")
UNLIMITED = Budgets(per_minute=100_000, lookup_per_minute=100_000, sign_in_per_hour=100_000)


class Clock:
    def __init__(self, at: datetime = START):
        self.at = at

    def __call__(self) -> datetime:
        return self.at

    def advance(self, **delta) -> None:
        self.at += timedelta(**delta)


@pytest.fixture
def clock() -> Clock:
    return Clock()


@pytest.fixture
def mail_dir(tmp_path, monkeypatch) -> Path:
    sink = tmp_path / "mail"
    monkeypatch.setenv("MAIL_PROVIDER", "sink")
    monkeypatch.setenv("MAIL_SINK_DIR", str(sink))
    monkeypatch.setenv("SITE_URL", SITE)
    monkeypatch.setenv("WEB_SERVER_TOKEN", WEB_TOKEN)
    return sink


def make_client(database_url, clock, budgets=UNLIMITED, **kwargs) -> TestClient:
    app = create_app(database_url=database_url, clock=clock, budgets=budgets)
    return TestClient(app, headers={"x-compromised-web": WEB_TOKEN}, **kwargs)


@pytest.fixture
def api(conn, database_url, mail_dir, clock):
    with make_client(database_url, clock) as client:
        yield client


def inbox(mail_dir: Path) -> list[dict]:
    """Messages the development sink wrote, oldest first."""
    if not mail_dir.exists():
        return []
    return [json.loads(p.read_text()) for p in sorted(mail_dir.glob("*.json"))]


def messages_to(mail_dir: Path, address: str) -> list[dict]:
    return [m for m in inbox(mail_dir) if m["to"] == address]


def link_token(message: dict) -> str:
    found = LINK.search(message["text"])
    assert found, message["text"]
    return found.group(1)


def new_binding() -> str:
    return secrets.token_urlsafe(32)


@dataclass
class Browser:
    """One browser, as the web server sees it: the binding cookie it set when the reader asked
    for a link, and the session cookie after sign-in."""

    binding: str
    session: str | None = None
    csrf: str | None = None

    def headers(self, csrf: bool = True) -> dict[str, str]:
        out = {}
        if self.session:
            out["x-compromised-session"] = self.session
        if csrf and self.csrf:
            out["x-compromised-csrf"] = self.csrf
        return out


def request_link(api: TestClient, address: str, browser: Browser | None = None):
    browser = browser or Browser(binding=new_binding())
    return api.post("/v1/auth/links", json={"email": address, "binding": browser.binding})


def open_link(api: TestClient, token: str, browser: Browser, email: str | None = None):
    body = {"token": token, "binding": browser.binding}
    if email is not None:
        body["email"] = email
    return api.post("/v1/auth/sessions", json=body, headers=browser.headers(csrf=False))


def sign_in(api: TestClient, mail_dir: Path, address: str, browser: Browser | None = None):
    """The whole flow in one browser. Returns the signed-in browser."""
    browser = browser or Browser(binding=new_binding())
    assert request_link(api, address, browser).status_code == 202
    token = link_token(messages_to(mail_dir, address)[-1])
    response = open_link(api, token, browser)
    assert response.status_code == 201, response.text
    browser.session = response.json()["session"]
    browser.csrf = api.get("/v1/account", headers=browser.headers()).json()["csrf_token"]
    return browser
