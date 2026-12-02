"""The mail outbox: every alert, digest and team email is queued here and sent by the worker.

Why: an email must be sent at most once even when the worker crashes or retries.
- Queueing is at most once: each email has a ``dedupe_key`` (``alert:<account>:<event>:<level>``,
  ``digest:<account>:<week>`` ...) that the table keeps unique, written in the same transaction
  as the record that caused it.
- Sending is safe to repeat: the provider's Idempotency-Key is derived from the dedupe key, so a
  send retried after a crash between "sent" and "marked sent" is recognised by Resend (it keeps
  keys for 24 hours; every retry here happens within that).
- Once sent, or given up on after ``MAX_ATTEMPTS``, the row's address and words are cleared; the
  row stays so the same email is never queued again.

Logs name the kind of email and the outcome only, never an address, subject or text.
"""

import hashlib
import logging
from datetime import datetime, timedelta

import psycopg
from psycopg.types.json import Jsonb

from compromised import mail
from compromised.email_texts import Email

log = logging.getLogger("compromised.outbox")

MAX_ATTEMPTS = 5
BATCH = 100
# An email still unsent this long after it was queued is dropped, not sent late: an alert from
# yesterday is noise, and past Resend's 24-hour idempotency window a send interrupted by a crash
# could no longer be recognised as a repeat. (Email queued while no provider was configured is
# dropped the same way when one is switched on.)
STALE_AFTER = timedelta(hours=20)


def queue(
    conn: psycopg.Connection,
    *,
    dedupe_key: str,
    kind: str,
    to: str,
    email: Email,
    now: datetime,
    headers: dict[str, str] | None = None,
    account_id: int | None = None,
    recipient_id=None,
) -> bool:
    """Queue one email. False when an email with this key was already queued (ever)."""
    row = conn.execute(
        "insert into mail_outbox (dedupe_key, kind, account_id, recipient_id, to_address,"
        " subject, text_body, html_body, headers, next_attempt_at, created_at)"
        " values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)"
        " on conflict (dedupe_key) do nothing returning id",
        (
            dedupe_key,
            kind,
            account_id,
            recipient_id,
            to,
            email.subject,
            email.text,
            email.html,
            Jsonb(headers or {}),
            now,
            now,
        ),
    ).fetchone()
    return row is not None


def idempotency_key(dedupe_key: str) -> str:
    return "compromised-" + hashlib.sha256(dedupe_key.encode()).hexdigest()


def backoff(attempts: int) -> timedelta:
    """1, 2, 4, 8 minutes: every retry is well inside the provider's 24 hours."""
    return timedelta(minutes=2 ** max(attempts - 1, 0))


def send_due(conn: psycopg.Connection, mailer: mail.Mailer, now: datetime) -> dict[str, int]:
    """Send every queued email that is due. Returns counts by outcome."""
    counts = {"sent": 0, "retry": 0, "failed": 0}
    stale = conn.execute(
        "update mail_outbox set status = 'failed', to_address = null, subject = null,"
        " text_body = null, html_body = null, headers = null"
        " where status = 'pending' and created_at < %s returning id",
        (now - STALE_AFTER,),
    ).fetchall()
    if stale:
        log.warning("emails dropped as stale", extra={"count": len(stale)})
    rows = conn.execute(
        "select id, dedupe_key, kind, to_address, subject, text_body, html_body, headers,"
        " attempts from mail_outbox where status = 'pending' and next_attempt_at <= %s"
        " order by id limit %s",
        (now, BATCH),
    ).fetchall()
    for row_id, key, kind, to, subject, text, html, headers, attempts in rows:
        message = mail.Message(
            to=to,
            subject=subject,
            text=text,
            idempotency_key=idempotency_key(key),
            html=html,
            headers=headers or None,
        )
        try:
            mailer.send(message)
        except mail.MailFailed as exc:
            attempts += 1
            if attempts >= MAX_ATTEMPTS:
                _finish(conn, row_id, "failed", None, attempts)
                counts["failed"] += 1
                log.warning("email gave up", extra={"kind": kind, "reason": str(exc)})
            else:
                conn.execute(
                    "update mail_outbox set attempts = %s, next_attempt_at = %s where id = %s",
                    (attempts, now + backoff(attempts), row_id),
                )
                counts["retry"] += 1
                log.warning("email failed", extra={"kind": kind, "reason": str(exc)})
            continue
        _finish(conn, row_id, "sent", now, attempts + 1)
        counts["sent"] += 1
    if rows:
        log.info("emails", extra=counts)
    return counts


def _finish(conn, row_id: int, status: str, sent_at: datetime | None, attempts: int) -> None:
    conn.execute(
        "update mail_outbox set status = %s, sent_at = %s, attempts = %s, to_address = null,"
        " subject = null, text_body = null, html_body = null, headers = null where id = %s",
        (status, sent_at, attempts, row_id),
    )
