"""Views, counted without keeping anything that identifies a reader.

The web app's server calls ``POST /v1/events/{id}/view`` once per real page render, naming the
reader's address (``X-Compromised-Client``, as for rate limits) and passing their User-Agent in
the body. A view counts unless:
- the agent is a bot, crawler or link-preview fetcher (``is_bot``), or
- the same reader (address and agent) already counted a view of the same incident in the last
  ``WINDOW`` seconds.

What is kept, and where: the database holds only each incident's count. To tell a repeat, this
process keeps in memory, for ``WINDOW`` seconds, a keyed hash (HMAC-SHA-256) of address, agent
and incident under a random key made when the process starts and never written anywhere; it
cannot be turned back into an address, and a restart forgets it all (a repeat view right after a
restart counts again, which is accepted). At most ``MAX_ENTRIES`` are kept, oldest dropped first.
The address and agent are never logged.
"""

import hashlib
import hmac
import re
import secrets
from collections import OrderedDict
from collections.abc import Callable

WINDOW = 30 * 60
MAX_ENTRIES = 200_000
MAX_AGENT = 512

# Crawlers, link-preview fetchers, monitors and HTTP libraries. Matched anywhere in the agent.
BOTS = re.compile(
    r"bot\b|bot/|crawl|spider|slurp|preview|facebookexternalhit|facebot|embedly|quora link"
    r"|whatsapp|telegram|skypeuripreview|vkshare|pinterest|redditbot|slackbot|discordbot"
    r"|twitterbot|linkedinbot|bingpreview|google-inspectiontool|googleother|apis-google"
    r"|mediapartners|lighthouse|headless|phantomjs|puppeteer|playwright|selenium|curl/|wget/"
    r"|python-requests|python-httpx|aiohttp|go-http-client|okhttp|java/|libwww|httpclient"
    r"|node-fetch|axios|postman|insomnia|uptime|pingdom|monitor|statuscake|check_http"
    r"|scrapy|feedfetcher|rss|validator|archive\.org|ia_archiver|semrush|ahrefs|mj12|dotbot"
    r"|petalbot|yandex|baiduspider|bytespider|gptbot|claudebot|anthropic-ai|ccbot|perplexity",
    re.IGNORECASE,
)


def is_bot(agent: str | None) -> bool:
    """True for an agent that is not a person's browser, or that says nothing."""
    agent = (agent or "").strip()
    if len(agent) < 12 or not agent.startswith("Mozilla/"):
        return True
    return bool(BOTS.search(agent))


class ViewCounter:
    """Whether a view should be counted (see the module docstring)."""

    def __init__(self, monotonic: Callable[[], float], window: float = WINDOW):
        self._now = monotonic
        self._window = window
        self._key = secrets.token_bytes(32)
        self._seen: OrderedDict[bytes, float] = OrderedDict()

    def _digest(self, client: str, agent: str, event_id: int) -> bytes:
        message = f"{client}\x00{agent}\x00{event_id}".encode()
        return hmac.new(self._key, message, hashlib.sha256).digest()

    def should_count(self, *, client: str | None, agent: str | None, event_id: int) -> bool:
        if is_bot(agent):
            return False
        now = self._now()
        while self._seen:
            _, oldest = next(iter(self._seen.items()))
            if now - oldest < self._window:
                break
            self._seen.popitem(last=False)
        key = self._digest(client or "", (agent or "")[:MAX_AGENT], event_id)
        if key in self._seen:
            return False
        self._seen[key] = now
        while len(self._seen) > MAX_ENTRIES:
            self._seen.popitem(last=False)
        return True

    def __len__(self) -> int:
        return len(self._seen)
