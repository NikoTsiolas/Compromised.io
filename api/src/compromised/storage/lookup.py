"""The exposure lookup's queries (#12). Parameterised; read-only. Nothing a reader types is
written anywhere: the names arrive in a request body, are used as query parameters and are
dropped with the response."""

from datetime import datetime

import psycopg
from psycopg.rows import dict_row

from compromised.records import Event
from compromised.storage import EVENT_COLUMNS, events_from_rows

LOOKUP_DAYS = 90
EVENTS_PER_NAME = 50


def stored_organization(conn: psycopg.Connection, name: str) -> str | None:
    """An affected organization the stored incidents name exactly as ``name``, ignoring case."""
    row = conn.execute(
        "select organization from events where not commentary"
        " and lower(organization) = lower(%s) order by published_at desc limit 1",
        (name,),
    ).fetchone()
    return row[0] if row else None


def events_about(
    conn: psycopg.Connection,
    *,
    keys: list[str],
    organization: str | None,
    since: datetime,
    limit: int = EVENTS_PER_NAME,
) -> list[Event]:
    """Incidents (not commentary) published since ``since`` whose organization is one of the
    catalog ``keys`` or, case aside, is ``organization``; newest first."""
    with conn.cursor(row_factory=dict_row) as cur:
        rows = cur.execute(
            f"select {EVENT_COLUMNS} from events"
            " where not commentary and published_at >= %s"
            " and (organization_key = any(%s) or lower(organization) = lower(%s))"
            " order by published_at desc, id desc limit %s",
            (since, keys, organization, limit),
        ).fetchall()
        return events_from_rows(cur, rows)
