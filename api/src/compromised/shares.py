"""Share links that can say who shared them (docs/api-incident-substance.md, section 11).

A signed-in reader makes a link for an incident, by name (their display name) or anonymously. The
link is ``/s/<token>``: 22 random URL-safe characters (132 bits), nothing personal. Only the
token's SHA-256 is stored, with the incident, the sharing account, whether it is anonymous and
when it was made and ends. The name is read from the account when the link is opened, so a name
changed or removed changes every link, and deleting the account deletes its links.

The public answer carries the incident's summary, verdict, general guidance and sources, and the
sharer's display name (None when anonymous or not set). Nothing else about the sharer.
"""

import hashlib
import re
import secrets
from datetime import datetime, timedelta

import psycopg

from compromised import storage, substance
from compromised.pipeline.roles import EVENT_TYPES

DEFAULT_DAYS = 90
MAX_DAYS = 365
TOKEN = re.compile(r"^[A-Za-z0-9_-]{22}$")


def well_formed(token: str) -> bool:
    return bool(TOKEN.match(token or ""))


def digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def create(
    conn: psycopg.Connection,
    account_id: int,
    event_id: int,
    *,
    anonymous: bool,
    days: int,
    now: datetime,
) -> dict:
    token = secrets.token_urlsafe(16)[:22]
    expires_at = now + timedelta(days=days)
    storage.add_share(conn, digest(token), event_id, account_id, anonymous, now, expires_at)
    name = None if anonymous else storage.display_name(conn, account_id)
    return {"token": token, "path": f"/s/{token}", "expires_at": expires_at, "shared_by": name}


def open_share(
    conn: psycopg.Connection, token: str, now: datetime, *, serve_unreviewed: bool
) -> dict | None:
    found = storage.share(conn, digest(token), now)
    if found is None:
        return None
    event = storage.get_event(conn, found["event_id"])
    if event is None:
        return None
    publishers = {s.record_id: s.publisher for s in event.sources}
    return {
        "shared_by": found["shared_by"],
        "expires_at": found["expires_at"],
        "incident": {
            "id": event.id,
            "headline": event.title,
            "published_at": event.published_at,
            "summary": event.summary,
            "event_type": event.event_type,
            "event_type_label": EVENT_TYPES[event.event_type],
            # "listed": published_at is the day CISA listed the flaw (show it as a UTC date).
            "date_kind": (
                "listed"
                if event.sources and event.sources[0].source_id == "cisa-kev"
                else "reported"
            ),
            "organisation": (
                event.roles.victims[0].name
                if event.roles.victims
                else (
                    None
                    if event.affected_organization == "unknown"
                    else event.affected_organization
                )
            ),
        },
        "verdict": substance.verdict_out(event.verdict, publishers),
        "guidance": substance.guidance_out(conn, event, serve_unreviewed=serve_unreviewed),
        "sources": [
            {"publisher": s.publisher, "url": s.url, "headline": s.headline} for s in event.sources
        ],
    }
