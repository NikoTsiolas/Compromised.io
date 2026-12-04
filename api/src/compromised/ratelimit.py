"""Per-client rate limiting for the API (#14), in process.

Every client has a token bucket per budget: it holds a minute's worth of requests and refills
steadily, so a client can burst up to its per-minute budget and then continues at that rate.
The lookup (POST /v1/lookup) and a reader's report (POST /v1/reports, #23) share their own,
smaller budget. A refused request is answered 429
with Retry-After before it reaches any route or the database. /healthz is never limited (the
platform's health check calls it).

Who the client is (``client_key``):
- The web app's server calls the API for every page it renders, so on its own it would look like
  one client. It proves itself with the shared secret WEB_SERVER_TOKEN in X-Compromised-Web and
  may then name the reader it is acting for in X-Compromised-Client: that reader gets their own
  budget. Without a named reader its requests share the larger web budget (page renders).
  Without the right secret both headers are ignored.
- Otherwise the client is the address the connection came from or, when TRUSTED_PROXY_HEADER
  names a header that the platform's edge proxy sets (Railway: see the README), the address in
  that header. The header is read only when configured: anywhere else a client could write it.
- IPv6 clients are grouped by /64, the block one subscriber is usually given.

The buckets live in this process's memory. That is correct for one API instance, which is how
the API is deployed. Run several instances and each keeps its own buckets, so a client gets the
budget once per instance; a shared store (Redis, or a Postgres table) would be needed then. A
restart forgets every bucket. At most ``MAX_CLIENTS`` buckets are kept, the least recently used
dropped first (a dropped client simply starts again with a full bucket).
"""

import hmac
import ipaddress
import json
import logging
import re
from collections import OrderedDict
from collections.abc import Callable
from dataclasses import dataclass

log = logging.getLogger("compromised.api")

WEB_TOKEN_HEADER = "x-compromised-web"
WEB_CLIENT_HEADER = "x-compromised-client"
MAX_CLIENTS = 50_000
UNLIMITED_PATHS = frozenset({"/healthz"})
SIGN_IN_PATH = "/v1/auth/links"
ENGAGEMENT_PATH = re.compile(
    r"^/v1/(?:events/\d+/(?:view|reactions/[a-z_]+|steps/[a-z0-9-]+|comments)|shares"
    r"|comments/\d+(?:/report)?)$"
)
REFUSED = "Too many requests. Please wait a moment and try again."


@dataclass(frozen=True)
class Budgets:
    """Requests per minute. ``web_per_minute`` is the web server's own budget for page renders
    that name no reader."""

    per_minute: int = 120
    lookup_per_minute: int = 20
    web_per_minute: int = 3000
    # Sign-in link requests (#24), per client per hour, whoever the client is (a named reader or
    # the web server itself): every request sends an email, so this budget is never shared out.
    sign_in_per_hour: int = 10
    # Views and likes, per reader per minute (docs/api-incident-substance.md).
    engagement_per_minute: int = 30


class TokenBuckets:
    def __init__(self, monotonic: Callable[[], float], max_clients: int = MAX_CLIENTS):
        self._now = monotonic
        self._max = max_clients
        self._buckets: OrderedDict[tuple[str, str], tuple[float, float]] = OrderedDict()

    def take(self, key: tuple[str, str], per_minute: float, capacity: float | None = None) -> float:
        """Take one request from ``key``'s bucket, which holds ``capacity`` requests (default a
        minute's worth) and refills at ``per_minute``. Returns 0 if allowed, else the seconds
        until one request is available again."""
        now = self._now()
        capacity = float(capacity if capacity is not None else per_minute)
        rate = per_minute / 60.0
        tokens, last = self._buckets.pop(key, (capacity, now))
        tokens = min(capacity, tokens + (now - last) * rate)
        if tokens >= 1:
            self._store(key, tokens - 1, now)
            return 0.0
        self._store(key, tokens, now)
        return (1 - tokens) / rate

    def _store(self, key, tokens, now):
        self._buckets[key] = (tokens, now)
        while len(self._buckets) > self._max:
            self._buckets.popitem(last=False)


def client_key(
    headers: dict[str, str],
    peer: str | None,
    *,
    proxy_header: str | None,
    web_token: str | None,
) -> tuple[str, str]:
    """(kind, identity): kind is "reader" (a person's address) or "web" (the web server's own
    page renders)."""
    if web_token:
        sent = headers.get(WEB_TOKEN_HEADER, "")
        if sent and hmac.compare_digest(sent.encode(), web_token.encode()):
            reader = _address(headers.get(WEB_CLIENT_HEADER, ""))
            return ("reader", reader) if reader else ("web", "web")
    if proxy_header:
        forwarded = _forwarded(headers.get(proxy_header.lower(), ""))
        if forwarded:
            return "reader", forwarded
    return "reader", _address(peer or "") or "unknown"


def _forwarded(value: str) -> str | None:
    """The address a proxy header carries. For a list (X-Forwarded-For) the last entry is the
    one the nearest proxy, the trusted one, added; earlier entries are whatever the client
    sent."""
    if not value:
        return None
    return _address(value.split(",")[-1])


def _address(value: str) -> str | None:
    try:
        ip = ipaddress.ip_address(value.strip())
    except ValueError:
        return None
    if isinstance(ip, ipaddress.IPv6Address):
        if ip.ipv4_mapped is not None:
            return str(ip.ipv4_mapped)
        return str(ipaddress.ip_network(f"{ip}/64", strict=False))
    return str(ip)


class RateLimit:
    """ASGI middleware applying the budgets."""

    def __init__(
        self,
        app,
        *,
        budgets: Budgets,
        monotonic: Callable[[], float],
        proxy_header: str | None,
        web_token: str | None,
    ):
        self.app = app
        self.budgets = budgets
        self.buckets = TokenBuckets(monotonic)
        self.proxy_header = proxy_header
        self.web_token = web_token

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["path"] in UNLIMITED_PATHS:
            return await self.app(scope, receive, send)
        headers = {k.decode("latin-1"): v.decode("latin-1") for k, v in scope["headers"]}
        peer = (scope.get("client") or (None,))[0]
        kind, who = client_key(
            headers, peer, proxy_header=self.proxy_header, web_token=self.web_token
        )
        is_lookup = scope["path"] in ("/v1/lookup", "/v1/reports", "/v1/feed/for-services")
        if ENGAGEMENT_PATH.match(scope["path"]) and scope["method"] in ("POST", "PUT", "DELETE"):
            # Views, reactions, ticked steps and share links (compromised.engagement): one
            # reader's own small budget, whether the web server names the reader or not.
            wait = self.buckets.take(("engagement", who), self.budgets.engagement_per_minute)
            if wait > 0:
                return await self._refuse(send, "engagement", scope["path"], wait)
            return await self.app(scope, receive, send)
        if scope["path"] == SIGN_IN_PATH and scope["method"] == "POST":
            hourly = self.budgets.sign_in_per_hour
            wait = self.buckets.take(("sign-in", who), hourly / 60, capacity=hourly)
            if wait > 0:
                return await self._refuse(send, "sign-in", scope["path"], wait)
            return await self.app(scope, receive, send)
        if kind == "web":
            budget, per_minute = "web", self.budgets.web_per_minute
        elif is_lookup:
            budget, per_minute = "lookup", self.budgets.lookup_per_minute
        else:
            budget, per_minute = "api", self.budgets.per_minute
        wait = self.buckets.take((budget, who), per_minute)
        if wait <= 0:
            return await self.app(scope, receive, send)
        await self._refuse(send, budget, scope["path"], wait)

    async def _refuse(self, send, budget: str, path: str, wait: float):
        # The client's address is not logged: the budget and path are enough to see abuse.
        log.warning("rate limited", extra={"budget": budget, "path": path})
        body = json.dumps({"detail": REFUSED}).encode()
        await send(
            {
                "type": "http.response.start",
                "status": 429,
                "headers": [
                    (b"content-type", b"application/json"),
                    (b"content-length", str(len(body)).encode()),
                    (b"retry-after", str(max(1, int(wait + 0.999))).encode()),
                    (b"cache-control", b"no-store"),
                ],
            }
        )
        await send({"type": "http.response.body", "body": body})
