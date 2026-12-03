"""Posting to a team's chat channel through an incoming webhook (Slack or Microsoft Teams).

The webhook URL is pasted by a team owner, so it is untrusted input that makes this server send
requests. What stops it being used to reach anything else:

- An allow-list of hosts (docs/api-email-and-teams.md, section 4, with Microsoft's and Slack's
  pages): Slack ``hooks.slack.com``; Microsoft Teams Workflows hosts ending
  ``.environment.api.powerplatform.com`` or ``.logic.azure.com``. HTTPS only, port 443, no user
  or password in the URL, no IP literals.
- Every address the host resolves to must be a public one: loopback, private, link-local,
  shared, multicast, reserved and unspecified addresses (IPv4 and IPv6) are refused. Checked at
  every post, not only when the URL is saved. (The connection then resolves the name again; a
  name on these vendors' domains is not one an attacker can point elsewhere between the two.)
- No redirect is ever followed: a 3xx answer is a failure.
- Timeouts (5 s to connect, 10 s to read, 15 s in all), a cap on what we send (24 KB, under
  Microsoft's documented 28 KB) and on what we read back (4 KB).

The URL is a secret: stored only encrypted (Fernet from ``cryptography``, keys from
WEBHOOK_ENCRYPTION_KEY, the first encrypting and all decrypting so keys can be rotated), never
returned after it is saved, never logged (failures carry a reason we wrote, never an exception's
text, which could quote the URL), shown only as ``url_hint``.

Message content is ours: the verdict, the headline, the matching tool and a link to our site.
Feed text is escaped for Slack mrkdwn (``&``, ``<``, ``>``: Slack's documented control
characters; escaping ``<`` also stops ``<!channel>``-style mentions) and, for Teams, placed only in
Adaptive Card ``TextRun``s, which render no Markdown.
"""

import asyncio
import ipaddress
import json
import socket
from collections.abc import Callable
from dataclasses import dataclass
from urllib.parse import urlsplit

import httpx
from cryptography.fernet import Fernet, InvalidToken, MultiFernet

SLACK_HOSTS = frozenset({"hooks.slack.com"})
TEAMS_HOST_SUFFIXES = (".environment.api.powerplatform.com", ".logic.azure.com")
MAX_URL = 2048
MAX_SEND = 24 * 1024
MAX_READ = 4 * 1024
CONNECT_TIMEOUT = 5.0
READ_TIMEOUT = 10.0
TOTAL_TIMEOUT = 15.0
# Answers meaning the channel is gone or refuses us: the channel is disabled at once.
PERMANENT = frozenset({401, 403, 404, 410})

Resolver = Callable[[str], list[str]]


class InvalidWebhook(ValueError):
    """Not a webhook address we will post to. The message is ours, safe to show."""


@dataclass(frozen=True)
class Outcome:
    ok: bool
    permanent: bool = False
    reason: str | None = None  # a sentence of ours; never the URL or an exception's text


# --- the URL ------------------------------------------------------------------------------------


def _host_allowed(kind: str, host: str) -> bool:
    if kind == "slack":
        return host in SLACK_HOSTS
    if kind == "teams":
        for suffix in TEAMS_HOST_SUFFIXES:
            if host.endswith(suffix):
                prefix = host[: -len(suffix)]
                labels = prefix.split(".")
                return bool(prefix) and all(
                    label
                    and len(label) <= 63
                    and label.replace("-", "").isalnum()
                    and label.isascii()
                    for label in labels
                )
    return False


def kind_of(url: str) -> str | None:
    host = (urlsplit(url).hostname or "").lower()
    for kind in ("slack", "teams"):
        if _host_allowed(kind, host):
            return kind
    return None


def check_url(kind: str, url: object) -> str:
    """The URL, if it is one we will post to for ``kind``; else InvalidWebhook."""
    if not isinstance(url, str):
        raise InvalidWebhook("not text")
    url = url.strip()
    if not url or len(url) > MAX_URL or any(c.isspace() or ord(c) < 32 for c in url):
        raise InvalidWebhook("length or characters")
    try:
        parts = urlsplit(url)
        port = parts.port
    except ValueError:
        raise InvalidWebhook("not a URL") from None
    if parts.scheme != "https":
        raise InvalidWebhook("not https")
    if parts.username is not None or parts.password is not None or "@" in parts.netloc:
        raise InvalidWebhook("credentials in URL")
    if port not in (None, 443):
        raise InvalidWebhook("port")
    if parts.fragment:
        raise InvalidWebhook("fragment")
    host = (parts.hostname or "").lower()
    try:
        ipaddress.ip_address(host)
        raise InvalidWebhook("IP literal")
    except ValueError:
        pass
    if not _host_allowed(kind, host):
        raise InvalidWebhook("host not allowed")
    if not parts.path or parts.path == "/":
        raise InvalidWebhook("no path")
    return url


def hint(url: str) -> str:
    """What may be shown of a webhook URL: its host and last 4 characters."""
    host = urlsplit(url).hostname or ""
    return f"{host}/…{url[-4:]}"


# --- addresses ----------------------------------------------------------------------------------


def system_resolver(host: str) -> list[str]:
    infos = socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM)
    return [info[4][0] for info in infos]


def is_public(address: str) -> bool:
    try:
        ip = ipaddress.ip_address(address.split("%", 1)[0])
    except ValueError:
        return False
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped:
        ip = ip.ipv4_mapped
    return ip.is_global and not (
        ip.is_private
        or ip.is_loopback
        or ip.is_link_local
        or ip.is_multicast
        or ip.is_reserved
        or ip.is_unspecified
    )


# --- encryption ---------------------------------------------------------------------------------


class Vault:
    def __init__(self, keys: tuple[str, ...]):
        self._fernet = MultiFernet([Fernet(k.encode()) for k in keys]) if keys else None

    @property
    def available(self) -> bool:
        return self._fernet is not None

    def seal(self, url: str) -> bytes:
        assert self._fernet is not None
        return self._fernet.encrypt(url.encode())

    def open(self, sealed: bytes) -> str | None:
        if self._fernet is None:
            return None
        try:
            return self._fernet.decrypt(bytes(sealed)).decode()
        except InvalidToken:
            return None


# --- posting ------------------------------------------------------------------------------------


async def post(
    url: str,
    payload: dict,
    *,
    user_agent: str,
    resolver: Resolver = system_resolver,
    transport: httpx.AsyncBaseTransport | None = None,
) -> Outcome:
    """POST ``payload`` as JSON to an allow-listed webhook. Never raises."""
    kind = kind_of(url)
    try:
        if kind is None:
            raise InvalidWebhook("host")
        check_url(kind, url)
    except InvalidWebhook:
        return Outcome(False, permanent=True, reason="The channel's address is not allowed.")
    host = urlsplit(url).hostname or ""
    try:
        addresses = await asyncio.to_thread(resolver, host)
    except (OSError, UnicodeError):
        return Outcome(False, reason="The channel's address could not be found.")
    if not addresses or not all(is_public(a) for a in addresses):
        return Outcome(False, permanent=True, reason="The channel's address is not allowed.")
    body = json.dumps(payload, ensure_ascii=False).encode()
    if len(body) > MAX_SEND:
        return Outcome(False, reason="The message was too large.")
    timeout = httpx.Timeout(READ_TIMEOUT, connect=CONNECT_TIMEOUT)
    try:
        async with asyncio.timeout(TOTAL_TIMEOUT):
            async with httpx.AsyncClient(
                transport=transport, follow_redirects=False, timeout=timeout, trust_env=False
            ) as client:
                request = client.build_request(
                    "POST",
                    url,
                    content=body,
                    headers={"Content-Type": "application/json", "User-Agent": user_agent},
                )
                response = await client.send(request, stream=True, follow_redirects=False)
                try:
                    read = 0
                    async for chunk in response.aiter_bytes():
                        read += len(chunk)
                        if read > MAX_READ:
                            break
                finally:
                    await response.aclose()
    except TimeoutError:
        return Outcome(False, reason="The channel did not answer in time.")
    except httpx.HTTPError:
        return Outcome(False, reason="The channel could not be reached.")
    status = response.status_code
    if 200 <= status < 300:
        return Outcome(True)
    if 300 <= status < 400:
        return Outcome(False, reason="The channel answered with a redirect, which we don't follow.")
    if status in PERMANENT:
        return Outcome(
            False,
            permanent=True,
            reason="The channel refused our posts (it may have been deleted).",
        )
    return Outcome(False, reason=f"The channel answered with an error ({status}).")


# --- messages -----------------------------------------------------------------------------------


def slack_escape(text: str) -> str:
    return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def _teams_text(text: str) -> str:
    # Adaptive Cards expand {{DATE(...)}} and {{TIME(...)}} in text; break any such opening.
    return text.replace("{{", "{\u200b{")


def message(kind: str, *, title: str, headline: str, line: str, url: str, link_text: str) -> dict:
    """A post for ``kind``. ``title`` and ``link_text`` are ours; ``headline`` and ``line`` may
    carry feed text or names typed by readers; ``url`` is on our own site."""
    if kind == "slack":
        text = f"*{slack_escape(title)}* · {slack_escape(headline)}"
        if line:
            text += f"\n{slack_escape(line)}"
        text += f"\n<{slack_escape(url)}|{slack_escape(link_text)}>"
        return {
            "text": slack_escape(f"{title}: {headline}"),
            "blocks": [
                {"type": "section", "text": {"type": "mrkdwn", "text": text, "verbatim": True}}
            ],
        }
    body = [
        {"type": "TextBlock", "text": _teams_text(title), "weight": "Bolder", "wrap": True},
        {
            "type": "RichTextBlock",
            "inlines": [{"type": "TextRun", "text": _teams_text(headline)}],
        },
    ]
    if line:
        body.append(
            {
                "type": "RichTextBlock",
                "inlines": [{"type": "TextRun", "text": _teams_text(line), "isSubtle": True}],
            }
        )
    return {
        "type": "message",
        "attachments": [
            {
                "contentType": "application/vnd.microsoft.card.adaptive",
                "contentUrl": None,
                "content": {
                    "type": "AdaptiveCard",
                    "$schema": "http://adaptivecards.io/schemas/adaptive-card.json",
                    "version": "1.4",
                    "body": body,
                    "actions": [{"type": "Action.OpenUrl", "title": link_text, "url": url}],
                },
            }
        ],
    }
