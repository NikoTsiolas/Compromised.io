"""The incident verdict, read through one small adapter (docs/api-email-and-teams.md).

The verdict (Act now, Worth checking, No action needed, Not enough known yet) is decided by the
incident-substance work, which stores it. This module only reads it and tolerates its absence:
before that work is merged, or for an incident without a verdict, the level is None and the
incident waits for the weekly email.

Where it is read from, the first that exists: a table ``event_verdicts(event_id, level)``, or a
column ``events.verdict_level``, or a JSON column ``events.verdict`` with a ``level`` key.
"""

import psycopg

from compromised.config import VERDICT_LEVELS

LABELS = {
    "act_now": "Act now",
    "worth_checking": "Worth checking",
    "not_enough_known": "Not enough known yet",
    "no_action": "No action needed",
    None: "No verdict yet",
}
# Higher is more urgent. An alert is sent again only when the level rises.
RANK = {"no_action": 0, "not_enough_known": 1, "worth_checking": 2, "act_now": 3}
# Order of sections in a digest and of keys in a summary.
ORDER = ("act_now", "worth_checking", "not_enough_known", "no_action", None)


def _source(conn: psycopg.Connection) -> str | None:
    """The SQL selecting (event_id, level) for ``%s`` ids, or None when no verdict is stored."""
    (table,) = conn.execute("select to_regclass('event_verdicts') is not null").fetchone()
    if table:
        return "select event_id, level from event_verdicts where event_id = any(%s)"
    columns = {
        r[0]
        for r in conn.execute(
            "select column_name from information_schema.columns"
            " where table_schema = current_schema() and table_name = 'events'"
            " and column_name in ('verdict_level', 'verdict')"
        )
    }
    if "verdict_level" in columns:
        return "select id, verdict_level from events where id = any(%s)"
    if "verdict" in columns:
        return "select id, verdict->>'level' from events where id = any(%s)"
    return None


def levels(conn: psycopg.Connection, event_ids: list[int]) -> dict[int, str | None]:
    """Each event's verdict level; None when it has none (or a level this code does not know)."""
    out: dict[int, str | None] = dict.fromkeys(event_ids)
    if not event_ids:
        return out
    sql = _source(conn)
    if sql is None:
        return out
    for event_id, level in conn.execute(sql, (list(event_ids),)):
        out[event_id] = level if level in VERDICT_LEVELS else None
    return out


def details(conn: psycopg.Connection, event_id: int) -> dict:
    """``{"reason", "ai_assisted"}`` for one event when the store has them, else empty."""
    (table,) = conn.execute("select to_regclass('event_verdicts') is not null").fetchone()
    if not table:
        return {}
    try:
        row = conn.execute(
            "select to_jsonb(v) from event_verdicts v where event_id = %s", (event_id,)
        ).fetchone()
    except psycopg.Error:
        return {}
    if not row or not row[0]:
        return {}
    found = row[0]
    reason = found.get("reason")
    return {
        "reason": reason if isinstance(reason, str) else None,
        "ai_assisted": bool(found.get("ai_assisted")),
    }
