"""Fixtures for the worker seam of email and teams: a clean store, the verdict store, settings
with a fixed site address, and the development mail sink as an inbox."""

import dataclasses
import json
from datetime import timedelta
from pathlib import Path

import pytest

from compromised import accounts, alerts, config, mail
from tests.notify.helpers import NOW, reset_email_and_teams

SITE = "https://compromised.example"


@pytest.fixture
def store(conn):
    reset_email_and_teams(conn)
    (existed,) = conn.execute("select to_regclass('event_verdicts') is not null").fetchone()
    if not existed:
        conn.execute(
            "create table event_verdicts ("
            " event_id bigint primary key references events (id) on delete cascade,"
            " level text not null, reason text not null, ai_assisted boolean not null,"
            " decided_at timestamptz not null)"
        )
    else:
        conn.execute("truncate event_verdicts")
    yield conn
    if not existed:
        conn.execute("drop table if exists event_verdicts")


@pytest.fixture
def settings() -> config.Settings:
    return dataclasses.replace(
        config.load(), site_url=SITE, mail_provider="sink", environment="test"
    )


@pytest.fixture
def sink(tmp_path) -> Path:
    return tmp_path / "mail"


@pytest.fixture
def mailer(sink) -> mail.FileSink:
    return mail.FileSink(sink)


def inbox(sink: Path) -> list[dict]:
    if not sink.exists():
        return []
    return [json.loads(p.read_text()) for p in sorted(sink.glob("*.json"))]


def reader(
    conn, address: str, *services: str, alerts_on=True, digest_on=False, at=NOW - timedelta(days=1)
) -> int:
    """An account with these services (catalog keys or names) and its email preferences."""
    (account_id,) = conn.execute(
        "insert into accounts (email, created_at) values (%s, %s) returning id", (address, at)
    ).fetchone()
    wanted = []
    for s in services:
        try:
            wanted.append(accounts.resolve_service(key=s))
        except KeyError:
            wanted.append(accounts.resolve_service(name=s))
    accounts.add_services(conn, account_id, wanted, at, all_or_nothing=True)
    alerts.set_preferences(conn, account_id, at, alerts=alerts_on, digest=digest_on)
    return account_id
