"""Email for one reader (docs/api-email-and-teams.md, section 1): preferences, the alert when a
service on their list is hit, the weekly digest, and unsubscribing.

The rule (one setting, ALERT_LEVELS, default Act now and Worth checking): an incident whose
verdict is one of those levels is alerted at once; everything else, an incident without a
verdict included, waits for the weekly digest. An account is alerted once per incident, and
again only if the verdict rises to a more urgent level than any already sent.

Queueing runs in the worker (``queue_alerts``, ``queue_digests``); sending is the outbox's.
"""

from datetime import datetime, timedelta

import psycopg

from compromised import accounts, config, email_texts, involvement, links, outbox, verdicts

# An incident is alerted only if first seen this recently (and after alerts were turned on), so
# a verdict that arrives late still alerts, but an old incident never does.
ALERT_WINDOW = timedelta(days=7)
DIGEST_HOUR = 8  # Mondays, UTC


# --- preferences --------------------------------------------------------------------------------


def preferences(conn: psycopg.Connection, account_id: int) -> dict:
    row = conn.execute(
        "select alerts, digest from account_email where account_id = %s", (account_id,)
    ).fetchone()
    alerts, digest = row if row else (False, False)
    return {"alerts": alerts, "digest": digest}


def set_preferences(
    conn: psycopg.Connection,
    account_id: int,
    now: datetime,
    *,
    alerts: bool | None = None,
    digest: bool | None = None,
) -> dict:
    current = preferences(conn, account_id)
    turning_on = alerts is True and not current["alerts"]
    new_alerts = current["alerts"] if alerts is None else alerts
    new_digest = current["digest"] if digest is None else digest
    conn.execute(
        "insert into account_email (account_id, alerts, alerts_since, digest, updated_at)"
        " values (%s, %s, %s, %s, %s)"
        " on conflict (account_id) do update set alerts = excluded.alerts,"
        " alerts_since = case when %s then excluded.alerts_since"
        "   else account_email.alerts_since end,"
        " digest = excluded.digest, updated_at = excluded.updated_at",
        (account_id, new_alerts, now if turning_on else None, new_digest, now, turning_on),
    )
    return {"alerts": new_alerts, "digest": new_digest}


# --- unsubscribing ------------------------------------------------------------------------------


def unsubscribe_url(settings: config.Settings, payload: str) -> str:
    return f"{settings.site_url}/email/unsubscribe?token={links.sign(settings.link_signing_key, payload)}"


def unsubscribe_headers(url: str) -> dict[str, str]:
    """RFC 8058 one-click unsubscribe."""
    return {
        "List-Unsubscribe": f"<{url}>",
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    }


def unsubscribe(conn: psycopg.Connection, key: str, token: object) -> dict | None:
    """Stop what a signed unsubscribe token names. None for a token that is not valid or names
    something no longer there."""
    payload = links.verify(key, token)
    if payload is None or not payload.startswith("u:"):
        return None
    _, kind, ident = (payload.split(":", 2) + ["", ""])[:3]
    try:
        if kind in ("alerts", "digest"):
            row = conn.execute(
                f"update account_email set {kind} = false where mail_key = %s returning 1",
                (ident,),
            ).fetchone()
            return {"stopped": kind, "team": None} if row else None
        if kind == "team":
            row = conn.execute(
                "delete from team_recipients r using teams t where r.id = %s and t.id = r.team_id"
                " returning t.name",
                (ident,),
            ).fetchone()
            return {"stopped": "team_digest", "team": row[0]} if row else None
    except psycopg.errors.InvalidTextRepresentation:
        return None
    return None


# --- alerts -------------------------------------------------------------------------------------


def _subscribers(conn, column: str) -> list[tuple[int, str, str, datetime | None]]:
    return conn.execute(
        f"select a.id, a.email, m.mail_key::text, m.alerts_since from account_email m"
        f" join accounts a on a.id = m.account_id where m.{column} order by a.id"
    ).fetchall()


def queue_alerts(conn: psycopg.Connection, settings: config.Settings, now: datetime) -> int:
    """Queue an alert for each account, each incident naming one of its services whose verdict
    is in ALERT_LEVELS and more urgent than any alert already sent for it. Returns how many."""
    if not settings.alert_levels or not settings.site_url:
        return 0
    queued = 0
    for account_id, email, mail_key, since in _subscribers(conn, "alerts"):
        services = accounts.list_services(conn, account_id)
        if not services:
            continue
        start = max(since or now, now - ALERT_WINDOW)
        found = involvement.involved(
            conn,
            [(str(s.id), s.interest) for s in services],
            "e.first_seen_at >= %s",
            [start],
        )
        if not found:
            continue
        levels = verdicts.levels(conn, list(found))
        names = {str(s.id): s.name for s in services}
        for event_id in sorted(found):
            level = levels[event_id]
            if level not in settings.alert_levels:
                continue
            queued += _alert(
                conn,
                settings,
                now,
                account_id,
                email,
                mail_key,
                event_id,
                level,
                [names[label] for label in found[event_id]],
            )
    return queued


def _alert(conn, settings, now, account_id, email, mail_key, event_id, level, names) -> int:
    with conn.transaction():
        sent = [
            r[0]
            for r in conn.execute(
                "select level from account_alerts where account_id = %s and event_id = %s",
                (account_id, event_id),
            )
        ]
        if any(verdicts.RANK.get(s, -1) >= verdicts.RANK[level] for s in sent):
            return 0
        conn.execute(
            "insert into account_alerts (account_id, event_id, level, queued_at)"
            " values (%s, %s, %s, %s)",
            (account_id, event_id, level, now),
        )
        (headline,) = conn.execute("select title from events where id = %s", (event_id,)).fetchone()
        detail = verdicts.details(conn, event_id)
        url = unsubscribe_url(settings, f"u:alerts:{mail_key}")
        message = email_texts.alert(
            settings.site_url,
            email_texts.Incident(event_id, headline, level, names),
            reason=detail.get("reason"),
            ai_assisted=detail.get("ai_assisted", False),
            unsubscribe_url=url,
        )
        outbox.queue(
            conn,
            dedupe_key=f"alert:{account_id}:{event_id}:{level}",
            kind="alert",
            to=email,
            email=message,
            now=now,
            headers=unsubscribe_headers(url),
            account_id=account_id,
        )
    return 1


# --- the weekly digest --------------------------------------------------------------------------


def week_start(now: datetime) -> datetime:
    """Monday DIGEST_HOUR:00 UTC of ``now``'s ISO week."""
    monday = (now - timedelta(days=now.weekday())).replace(
        hour=DIGEST_HOUR, minute=0, second=0, microsecond=0
    )
    return monday


def digest_due(conn: psycopg.Connection, kind: str, now: datetime) -> str | None:
    """The ISO week whose digests are due now and not yet worked out, else None."""
    if now < week_start(now):
        return None
    week = email_texts.week_of(now)
    done = conn.execute(
        "select 1 from digest_weeks where kind = %s and week = %s", (kind, week)
    ).fetchone()
    return None if done else week


def mark_done(conn: psycopg.Connection, kind: str, week: str, now: datetime) -> None:
    conn.execute(
        "insert into digest_weeks (kind, week, done_at) values (%s, %s, %s) on conflict do nothing",
        (kind, week, now),
    )


def incidents_for(conn, labelled, names, where: str, params) -> list[email_texts.Incident]:
    """Incidents meeting ``where`` that involve the labelled interests, newest first."""
    found = involvement.involved(conn, labelled, where, params)
    if not found:
        return []
    levels = verdicts.levels(conn, list(found))
    rows = conn.execute(
        "select id, title from events where id = any(%s) order by first_seen_at desc, id desc",
        (list(found),),
    ).fetchall()
    out = [
        email_texts.Incident(i, title, levels[i], [names[label] for label in found[i]])
        for i, title in rows
    ]
    order = {level: n for n, level in enumerate(verdicts.ORDER)}
    return sorted(out, key=lambda i: order[i.level])


def queue_digests(conn: psycopg.Connection, settings: config.Settings, now: datetime) -> int:
    """Once a week, from Monday 08:00 UTC: one digest per account with the digest on and at
    least one incident first seen in the 7 days before. Returns how many were queued."""
    if not settings.site_url:
        return 0
    week = digest_due(conn, "digest", now)
    if week is None:
        return 0
    end = week_start(now)
    queued = 0
    for account_id, email, mail_key, _ in _subscribers(conn, "digest"):
        services = accounts.list_services(conn, account_id)
        incidents = incidents_for(
            conn,
            [(str(s.id), s.interest) for s in services],
            {str(s.id): s.name for s in services},
            "e.first_seen_at >= %s and e.first_seen_at < %s",
            [end - timedelta(days=7), end],
        )
        if not incidents:
            continue
        url = unsubscribe_url(settings, f"u:digest:{mail_key}")
        queued += outbox.queue(
            conn,
            dedupe_key=f"digest:{account_id}:{week}",
            kind="digest",
            to=email,
            email=email_texts.digest(settings.site_url, incidents, unsubscribe_url=url),
            now=now,
            headers=unsubscribe_headers(url),
            account_id=account_id,
        )
    mark_done(conn, "digest", week, now)
    return queued


# --- export -------------------------------------------------------------------------------------


def export(conn: psycopg.Connection, account_id: int) -> dict:
    sent = conn.execute(
        "select event_id, level, queued_at from account_alerts where account_id = %s"
        " order by queued_at, event_id",
        (account_id,),
    ).fetchall()
    return {
        **preferences(conn, account_id),
        "alerts_sent": [{"event_id": e, "level": lv, "sent_at": at} for e, lv, at in sent],
    }
