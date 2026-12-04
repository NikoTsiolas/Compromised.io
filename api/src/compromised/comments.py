"""Comments on an incident (docs/api-comments.md). Rules, 2026-12-03 (docs/wiki/accounts-and-
privacy.md, "Comments allowed"): signed-in only, text only (compromised.comment_text), every
comment held until Niko approves it (compromised.moderate), a report control on every comment.

What is stored is in storage/migrations/024_comments.sql: the text, the incident, the author's
account, the name shown, the time and the review state. Nothing else: no address, device or
browser. Comment text is untrusted; nothing here passes it to the AI, verdicts, scores, matching
or search, and it is answered as plain text.
"""

from datetime import datetime, timedelta

import psycopg
from psycopg.rows import dict_row

from compromised import comment_text, storage

ANONYMOUS = "Anonymous"

# Posting limits per account (my pick, 2026-12-03): three comments in ten minutes, twenty a day,
# and at most five waiting for review at once.
BURST = 3
BURST_WINDOW = timedelta(minutes=10)
PER_DAY = 20
MAX_WAITING = 5
PAGE_SIZE = 20
MAX_PAGE_SIZE = 50

# Shown beside every comment box (Niko: "a warning at each … comment section"). Claude's draft,
# 2026-12-03, not yet reviewed by Niko.
NOTICE = (
    "Comments are checked before anyone else sees them. Don't share personal details, yours or"
    " anyone else's: no names, email addresses, phone numbers, home addresses or account"
    " details. Links aren't allowed. Never post a password or a code you were sent. Comments"
    " are other readers' views, not advice from Compromised."
)

TOO_FAST = "You've posted several comments in a short time. Please wait a few minutes."
TOO_MANY_TODAY = "You've reached today's limit for comments. Please try again tomorrow."
TOO_MANY_WAITING = (
    f"You have {MAX_WAITING} comments waiting to be checked. You can post again once they have"
    " been."
)


class Refused(Exception):
    """A comment or request refused, with the status and the plain reason to answer."""

    def __init__(self, status: int, detail: str, rule: str | None = None):
        super().__init__(detail)
        self.status, self.detail, self.rule = status, detail, rule


def _out(row: dict, viewer: int | None) -> dict:
    return {
        "id": row["id"],
        "name": row["shown_name"],
        "text": row["body"],
        "posted_at": row["posted_at"],
        "state": "approved" if row["state"] == "approved" else "waiting",
        "mine": viewer is not None and row["account_id"] == viewer,
    }


def post(
    conn: psycopg.Connection,
    account_id: int,
    event_id: int,
    text: str,
    *,
    anonymous: bool,
    now: datetime,
) -> dict:
    """Store a comment, held for review, or raise Refused with a plain reason."""
    refusal = comment_text.check(text)
    if refusal is not None:
        raise Refused(422, refusal.reason, refusal.rule)
    burst, today, waiting = conn.execute(
        "select count(*) filter (where posted_at > %s), count(*) filter (where posted_at > %s),"
        " count(*) filter (where state = 'held')"
        " from comments where account_id = %s",
        (now - BURST_WINDOW, now - timedelta(days=1), account_id),
    ).fetchone()
    if waiting >= MAX_WAITING:
        raise Refused(429, TOO_MANY_WAITING)
    if burst >= BURST:
        raise Refused(429, TOO_FAST)
    if today >= PER_DAY:
        raise Refused(429, TOO_MANY_TODAY)
    name = None if anonymous else storage.display_name(conn, account_id)
    with conn.cursor(row_factory=dict_row) as cur:
        row = cur.execute(
            "insert into comments (event_id, account_id, body, shown_name, posted_at)"
            " values (%s, %s, %s, %s, %s) returning *",
            (event_id, account_id, comment_text.tidy(text), name or ANONYMOUS, now),
        ).fetchone()
    return _out(row, account_id)


def page(
    conn: psycopg.Connection,
    event_id: int,
    *,
    viewer: int | None,
    limit: int = PAGE_SIZE,
    after: int | None = None,
) -> dict:
    """Approved comments, oldest first, ``limit`` at a time after the comment ``after``; the
    real count of approved comments; and the viewer's own comments still waiting."""
    with conn.cursor(row_factory=dict_row) as cur:
        rows = cur.execute(
            "select * from comments where event_id = %s and state = 'approved' and id > %s"
            " order by id limit %s",
            (event_id, after or 0, limit + 1),
        ).fetchall()
        waiting = (
            cur.execute(
                "select * from comments where event_id = %s and account_id = %s"
                " and state = 'held' order by id",
                (event_id, viewer),
            ).fetchall()
            if viewer is not None
            else []
        )
    total = conn.execute(
        "select count(*) from comments where event_id = %s and state = 'approved'", (event_id,)
    ).fetchone()[0]
    more = len(rows) > limit
    rows = rows[:limit]
    return {
        "total": total,
        "comments": [_out(r, viewer) for r in rows],
        "next": rows[-1]["id"] if more else None,
        "waiting": [_out(r, viewer) for r in waiting],
        "notice": NOTICE,
        "max_length": comment_text.MAX_LENGTH,
    }


def report(conn: psycopg.Connection, account_id: int, comment_id: int) -> bool:
    """A reader reports a public comment: it goes back to held for Niko. A reader's second report
    of the same comment changes nothing. False when there is no public comment to report (a
    held comment shows only to its author, who cannot usefully report it)."""
    with conn.transaction():
        row = conn.execute(
            "select state, account_id from comments where id = %s for update", (comment_id,)
        ).fetchone()
        if row is None:
            return False
        state, author = row
        already = conn.execute(
            "select 1 from comment_reports where comment_id = %s and account_id = %s",
            (comment_id, account_id),
        ).fetchone()
        if already:
            return True
        if state != "approved" or author == account_id:
            return False
        conn.execute(
            "insert into comment_reports (comment_id, account_id) values (%s, %s)",
            (comment_id, account_id),
        )
        conn.execute(
            "update comments set state = 'held', decided_at = null where id = %s", (comment_id,)
        )
    return True


def delete_own(conn: psycopg.Connection, account_id: int, comment_id: int) -> bool:
    """The author deletes their comment, whatever its state: the row goes."""
    return (
        conn.execute(
            "delete from comments where id = %s and account_id = %s", (comment_id, account_id)
        ).rowcount
        > 0
    )


def export(conn: psycopg.Connection, account_id: int) -> list[dict]:
    """The reader's own comments, for the account export."""
    with conn.cursor(row_factory=dict_row) as cur:
        return cur.execute(
            "select c.id, c.event_id, e.title as headline, c.body as text, c.shown_name as name,"
            " c.posted_at, c.state from comments c join events e on e.id = c.event_id"
            " where c.account_id = %s order by c.posted_at, c.id",
            (account_id,),
        ).fetchall()


# --- moderation (compromised.moderate) -----------------------------------------------------------

DECISIONS = {"approve": "approved", "reject": "rejected", "remove": "removed"}


def held(conn: psycopg.Connection) -> list[dict]:
    """Comments waiting for review, oldest first, with their incident and how many readers
    reported them. Who wrote them is not shown: only the name they chose to show."""
    with conn.cursor(row_factory=dict_row) as cur:
        return cur.execute(
            "select c.id, c.event_id, e.title as incident, c.shown_name as name, c.posted_at,"
            " c.body as text, (select count(*) from comment_reports r where r.comment_id = c.id)"
            " as reports from comments c join events e on e.id = c.event_id"
            " where c.state = 'held' order by c.id"
        ).fetchall()


def decide(conn: psycopg.Connection, comment_id: int, decision: str, now: datetime) -> bool:
    """Approve or reject a held comment, or remove a public one. False when the comment is not
    in a state the decision applies to."""
    allowed_from = {"approve": "held", "reject": "held", "remove": "approved"}[decision]
    return (
        conn.execute(
            "update comments set state = %s, decided_at = %s where id = %s and state = %s",
            (DECISIONS[decision], now, comment_id, allowed_from),
        ).rowcount
        > 0
    )
