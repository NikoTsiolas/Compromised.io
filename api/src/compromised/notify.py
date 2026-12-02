"""The worker's notification pass (docs/api-email-and-teams.md): queue what is due, then send.

1. Reader alerts (``alerts.queue_alerts``) and, once a week, reader digests.
2. Team chat posts (``teams.queue_posts``) and, once a week, team emails.
3. Send queued email (``outbox.send_due``) and queued chat posts (``teams.send_posts``).

Each step is independent: one failing is logged and never stops the others or ingestion.
Queueing is idempotent, so running the pass twice, or after a crash, sends nothing twice.
"""

import logging
from datetime import datetime

import psycopg

from compromised import alerts, config, mail, outbox, teams, webhooks

log = logging.getLogger("compromised.notify")


async def run(
    conn: psycopg.Connection,
    settings: config.Settings,
    now: datetime,
    *,
    mailer: mail.Mailer | None,
    resolver: webhooks.Resolver = webhooks.system_resolver,
    transport=None,
) -> None:
    vault = webhooks.Vault(settings.webhook_encryption_keys)
    steps = [
        ("alerts", lambda: alerts.queue_alerts(conn, settings, now)),
        ("digests", lambda: alerts.queue_digests(conn, settings, now)),
        ("team posts", lambda: teams.queue_posts(conn, settings, now)),
        ("team digests", lambda: teams.queue_digests(conn, settings, now)),
        ("invitations", lambda: teams.forget_old_invitations(conn, now)),
    ]
    if mailer is not None:
        steps.append(("email", lambda: outbox.send_due(conn, mailer, now)))
    for name, step in steps:
        try:
            result = step()
            if isinstance(result, int) and result:
                log.info("queued", extra={"step": name, "count": result})
        except Exception:
            log.exception("notification step failed", extra={"step": name})
    if vault.available:
        try:
            await teams.send_posts(
                conn, settings, vault, now, resolver=resolver, transport=transport
            )
        except Exception:
            log.exception("notification step failed", extra={"step": "chat"})
