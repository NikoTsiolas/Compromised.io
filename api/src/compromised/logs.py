"""Structured logs for the API and the worker (#14): one JSON object per line on stdout.

What never reaches a line:
- Secrets. The values of ANTHROPIC_API_KEY, WEB_SERVER_TOKEN and the password in DATABASE_URL
  (and TEST_DATABASE_URL) are replaced by "[redacted]" wherever they appear, as are any
  database URL's password and anything shaped like an Anthropic key.
- What a reader typed. Requests are logged by this module's own access log (uvicorn's is off):
  method, the route's template (``/v1/events/{event_id}``), status and duration. Never the
  query string, the body or a path that matched no route. A failure inside a request logs the
  exception's type and where it happened, not its message, which could quote the input.
- Readers' addresses. Nothing here logs one.

The worker's own failures keep their messages (they are about publishers' feeds, not readers).
"""

import json
import logging
import os
import re
import sys
import time
import traceback
from datetime import UTC, datetime
from urllib.parse import urlsplit

REDACTED = "[redacted]"
SECRET_VARIABLES = (
    "ANTHROPIC_API_KEY",
    "WEB_SERVER_TOKEN",
    "RESEND_API_KEY",
    "LINK_SIGNING_KEY",
    "WEBHOOK_ENCRYPTION_KEY",
)
DATABASE_VARIABLES = ("DATABASE_URL", "TEST_DATABASE_URL", "E2E_DATABASE_URL")
SECRET_PATTERNS = (
    (re.compile(r"(postgres(?:ql)?://[^:/@\s]*:)[^@\s]+@"), rf"\1{REDACTED}@"),
    (re.compile(r"sk-ant-[A-Za-z0-9_\-]{8,}"), REDACTED),
    (re.compile(r"re_[A-Za-z0-9_]{16,}"), REDACTED),  # shaped like a Resend API key
    # Team chat webhook URLs are secrets (compromised.webhooks). Nothing logs one on purpose;
    # this catches one inside a library's message or an exception.
    (
        re.compile(
            r"(?i)https?://[^\s\"'<>]*(?:hooks\.slack|\.logic\.azure|\.api\.powerplatform)[^\s\"'<>]*"
        ),
        "[webhook]",
    ),
    # Anything shaped like an email address (#24). Nothing logs one on purpose; this catches an
    # address that slips into a library's message or an exception.
    (
        re.compile(r"[^\s@\"'<>(),;:]+@[A-Za-z0-9\-.\u0080-\uffff]+\.[A-Za-z\u0080-\uffff]{2,}"),
        "[email]",
    ),
)
# Loggers that handle requests. Their exceptions are logged without the message.
REQUEST_LOGGERS = ("compromised.api", "uvicorn", "fastapi", "starlette")

request_log = logging.getLogger("compromised.api")


def secrets_from_environment() -> list[str]:
    found = [os.environ.get(name, "") for name in SECRET_VARIABLES]
    for name in DATABASE_VARIABLES:
        try:
            found.append(urlsplit(os.environ.get(name, "")).password or "")
        except ValueError:
            pass
    # Short values could be ordinary words; real secrets are long.
    return sorted({s for s in found if len(s) >= 8}, key=len, reverse=True)


def redact(text: str, secrets: list[str]) -> str:
    for secret in secrets:
        text = text.replace(secret, REDACTED)
    for pattern, replacement in SECRET_PATTERNS:
        text = pattern.sub(replacement, text)
    return text


class JsonFormatter(logging.Formatter):
    _STANDARD = set(vars(logging.LogRecord("", 0, "", 0, "", None, None))) | {
        "message",
        "asctime",
        "color_message",  # uvicorn's copy of the message with terminal colours
    }

    def __init__(self, secrets: list[str]):
        super().__init__()
        self.secrets = secrets

    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "time": datetime.fromtimestamp(record.created, UTC).isoformat(),
            "level": record.levelname.lower(),
            "logger": record.name,
            "message": record.getMessage(),
        }
        payload.update({k: v for k, v in vars(record).items() if k not in self._STANDARD})
        if record.exc_info and record.exc_info[0] is not None:
            payload["exception"] = self._exception(record)
        return redact(json.dumps(payload, default=str), self.secrets)

    def _exception(self, record: logging.LogRecord) -> dict:
        kind, value, tb = record.exc_info
        frames = traceback.extract_tb(tb)
        out = {"type": kind.__name__}
        if frames:
            last = frames[-1]
            out["where"] = f"{last.filename}:{last.lineno} in {last.name}"
        if not record.name.startswith(REQUEST_LOGGERS):
            out["message"] = str(value)
            out["stack"] = "".join(traceback.format_list(frames))
        return out


def configure(stream=None, level: int = logging.INFO) -> None:
    """Send every log record, ours and the libraries', to ``stream`` (stdout) as JSON."""
    handler = logging.StreamHandler(stream or sys.stdout)
    handler.setFormatter(JsonFormatter(secrets_from_environment()))
    root = logging.getLogger()
    root.handlers[:] = [handler]
    root.setLevel(level)
    # HTTP client libraries log every URL they request at INFO; only their warnings are kept.
    for name in ("httpx", "httpx2", "httpcore"):
        logging.getLogger(name).setLevel(logging.WARNING)
    for name in ("uvicorn", "uvicorn.error", "uvicorn.access"):
        lib = logging.getLogger(name)
        lib.handlers[:] = []
        lib.propagate = True
    # Replaced by AccessLog, which leaves out query strings.
    logging.getLogger("uvicorn.access").disabled = True


class AccessLog:
    """ASGI middleware logging one line per request: method, route template, status, time."""

    def __init__(self, app, *, routes):
        self.app = app
        self.routes = routes

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        started = time.perf_counter()
        status = 500

        async def tracking_send(message):
            nonlocal status
            if message["type"] == "http.response.start":
                status = message["status"]
            await send(message)

        try:
            await self.app(scope, receive, tracking_send)
        except Exception:
            request_log.exception(
                "request failed", extra={"method": scope["method"], "path": self._route(scope)}
            )
            raise
        finally:
            request_log.info(
                "request",
                extra={
                    "method": scope["method"],
                    "path": self._route(scope),
                    "status": status,
                    "duration_ms": round((time.perf_counter() - started) * 1000, 1),
                },
            )

    def _route(self, scope) -> str:
        from starlette.routing import Match

        for route in self.routes:
            match, _ = route.matches(scope)
            if match == Match.FULL:
                return route.path
        return "(no route)"
