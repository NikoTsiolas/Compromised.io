"""Sending email (#24), behind one small interface with two implementations.

- ``FileSink`` (MAIL_PROVIDER=sink): writes each message as a JSON file into MAIL_SINK_DIR. For
  development and the test suites; ``config.load`` refuses it in production.
- ``Resend`` (MAIL_PROVIDER=resend): one POST to Resend's API per message, as documented at
  https://resend.com/docs/api-reference/emails/send-email (read 2026-12-01): ``POST
  https://api.resend.com/emails`` with ``Authorization: Bearer <key>``, a ``User-Agent`` (Resend
  refuses requests without one) and a JSON body ``{from, to, subject, text}``; an
  ``Idempotency-Key`` (at most 256 characters, honoured for 24 hours) makes a retried send
  harmless. Success is 200 with ``{"id": ...}``. Alerts and digests add ``html`` and ``headers``
  (List-Unsubscribe and List-Unsubscribe-Post), both fields of the same endpoint. Open and click
  tracking are settings of the sending domain in Resend's dashboard and must stay off.

With no provider configured, ``from_settings`` returns None and signing in is off.

Failures raise ``MailFailed`` carrying only the HTTP status: a provider's error text can quote
the recipient's address, which must never reach a log.
"""

import itertools
import json
import secrets
import time
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Protocol

import httpx

from compromised import config

RESEND_URL = "https://api.resend.com/emails"
_sequence = itertools.count()


@dataclass(frozen=True)
class Message:
    to: str
    subject: str
    text: str
    # Makes a retry of the same message safe at the provider: random per sign-in message,
    # derived from the outbox row for alerts and digests, so a send retried after a crash is
    # the same send.
    idempotency_key: str
    # An HTML part with the same words (alerts and digests); None sends text only.
    html: str | None = None
    # Extra headers, such as List-Unsubscribe. Names and values are ours, never a reader's.
    headers: dict[str, str] | None = None


class MailFailed(Exception):
    """Sending failed. Carries no address or provider text (see the module docstring)."""


class Mailer(Protocol):
    def send(self, message: Message) -> None: ...


class FileSink:
    def __init__(self, directory: str | Path):
        self.directory = Path(directory)

    def send(self, message: Message) -> None:
        self.directory.mkdir(parents=True, exist_ok=True)
        sent_at = datetime.now(UTC)
        # File names sort in sending order: nanoseconds, then a counter for ties.
        name = f"{time.time_ns():020d}-{next(_sequence):08d}-{secrets.token_hex(4)}.json"
        payload = {
            "to": message.to,
            "subject": message.subject,
            "text": message.text,
            "html": message.html,
            "headers": message.headers or {},
            "idempotency_key": message.idempotency_key,
            "sent_at": sent_at.isoformat(),
        }
        (self.directory / name).write_text(json.dumps(payload, ensure_ascii=False))


class Resend:
    def __init__(
        self,
        api_key: str,
        sender: str,
        user_agent: str,
        transport: httpx.BaseTransport | None = None,
    ):
        self.api_key = api_key
        self.sender = sender
        self.user_agent = user_agent
        self.transport = transport

    def send(self, message: Message) -> None:
        try:
            with httpx.Client(transport=self.transport, timeout=10.0) as client:
                response = client.post(
                    RESEND_URL,
                    headers={
                        "Authorization": f"Bearer {self.api_key}",
                        "User-Agent": self.user_agent,
                        "Idempotency-Key": message.idempotency_key,
                    },
                    json=_resend_body(self.sender, message),
                )
        except httpx.HTTPError as exc:
            raise MailFailed(type(exc).__name__) from None
        if response.status_code != 200:
            raise MailFailed(f"HTTP {response.status_code}")


def _resend_body(sender: str, message: Message) -> dict:
    body = {
        "from": sender,
        "to": [message.to],
        "subject": message.subject,
        "text": message.text,
    }
    if message.html is not None:
        body["html"] = message.html
    if message.headers:
        body["headers"] = dict(message.headers)
    return body


def from_settings(settings: config.Settings) -> Mailer | None:
    if settings.mail_provider == "sink":
        return FileSink(settings.mail_sink_dir)
    if settings.mail_provider == "resend" and settings.resend_api_key:
        return Resend(settings.resend_api_key, settings.mail_from, settings.user_agent)
    return None
