"""Helpers for the email and teams suites: incidents written straight into the store (with the
organisation, first-seen time and sources each test needs) and verdicts stored where the
incident-substance work stores them (``compromised.verdicts`` reads either way)."""

from datetime import UTC, datetime, timedelta
from itertools import count

from psycopg.types.json import Jsonb

from compromised import storage
from compromised.sources import REGISTRY

NOW = datetime(2026, 12, 2, 10, 0, tzinfo=UTC)  # a Wednesday
_urls = count(1)


def incident(
    conn,
    title: str,
    *,
    organization: str,
    organization_key: str | None = None,
    first_seen: datetime = NOW - timedelta(hours=1),
    published: datetime | None = None,
    sources: tuple[str, ...] = ("bleepingcomputer",),
    is_incident: bool = True,
) -> int:
    published = published or first_seen
    (event_id,) = conn.execute(
        "insert into events (title, published_at, first_seen_at, last_updated_at, organization,"
        " organization_key, is_incident) values (%s, %s, %s, %s, %s, %s, %s) returning id",
        (title, published, first_seen, first_seen, organization, organization_key, is_incident),
    ).fetchone()
    for source_id in sources:
        source = next(s for s in REGISTRY if s.id == source_id)
        storage.upsert_source(conn, source)
        n = next(_urls)
        conn.execute(
            "insert into source_records (source_id, guid, canonical_url, original_url, headline,"
            " published_at, fetched_at, metadata, event_id)"
            " values (%s, %s, %s, %s, %s, %s, %s, %s, %s)",
            (
                source_id,
                f"guid-{n}",
                f"https://example.com/{n}",
                f"https://example.com/{n}",
                title,
                published,
                first_seen,
                Jsonb({}),
                event_id,
            ),
        )
    return event_id


def verdict_store(conn) -> None:
    """The verdict table as the incident-substance work proposes it (empty)."""
    conn.execute(
        "create table if not exists event_verdicts ("
        " event_id bigint primary key references events (id) on delete cascade,"
        " level text not null, reason text not null, ai_assisted boolean not null,"
        " decided_at timestamptz not null)"
    )
    conn.execute("truncate event_verdicts")


def drop_verdict_store(conn) -> None:
    conn.execute("drop table if exists event_verdicts")


def set_verdict(conn, event_id: int, level: str, reason: str = "Reason.", ai: bool = False):
    conn.execute(
        "insert into event_verdicts (event_id, level, reason, ai_assisted, decided_at)"
        " values (%s, %s, %s, %s, %s) on conflict (event_id) do update set level = excluded.level,"
        " reason = excluded.reason, ai_assisted = excluded.ai_assisted",
        (event_id, level, reason, ai, NOW),
    )


def reset_email_and_teams(conn) -> None:
    conn.execute(
        "truncate teams, invitation_sends, team_invitation_log, mail_blocklist, digest_weeks,"
        " mail_outbox"
        " restart identity cascade"
    )
