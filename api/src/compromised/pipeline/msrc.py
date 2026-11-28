"""The MSRC Update Guide feed, and Microsoft's own severity for it from the MSRC SUG API.

The feed (about 5,800 items over two months) has no severity or exploited field and repeats a
guid for each revision of a CVE. So:

1. ``parse`` reads the feed, one item per CVE, titled by a fixed template. The newest revision's
   date is kept as ``revised_at``.
2. ``lookup`` asks the SUG API, in one query paged by Microsoft, for every non-Mariner CVE
   *released* inside the backfill window (on later polls, only those revised since the last
   lookup), with its ``severity``, ``exploited`` and ``releaseDate``. At most ``MAX_PAGES``
   requests a poll. Through the fetcher, so the same allow-list, timeouts and size cap apply.
3. ``apply_ratings`` keeps an entry only when its product is listed, Microsoft released it inside
   the window, and rates it Critical or reports it exploited; it is dated by that release.

"Within 30 days" means Microsoft first published the CVE within 30 days. The feed alone cannot
tell: it spans two months, so an old CVE whose earlier revisions have dropped off it looks new
by its first revision in the feed (on 2026-11-26, about 1,000 listed-product CVEs did). Decisions
recorded in docs/wiki/feed-scope-and-sources.md.
"""

import json
import re
from dataclasses import dataclass, field, replace
from datetime import UTC, datetime
from urllib.parse import quote, urlsplit

import httpx

from compromised import catalog
from compromised.pipeline.fetcher import FetchError, FetchPolicy, fetch
from compromised.pipeline.parsers import ParseError, parse_rss
from compromised.records import ParsedItem
from compromised.sources import MSRC_SUG, Source

TITLE = "Microsoft Update Guide: {name} ({cve})"
# "CVE-… <name>", or for Edge pickups of Chrome flaws "Chromium CVE-… …" / "Chromium: CVE-… …".
FEED_TITLE = re.compile(r"^(?P<chromium>Chromium:? )?(?P<cve>CVE-\d{4}-\d{4,})\s+(?P<name>.+)$")
IMPACT = re.compile(
    r"\s+(?:Remote Code Execution|Elevation of Privilege|Security Feature Bypass"
    r"|Information Disclosure|Denial of Service|Spoofing|Tampering)\s+Vulnerability$"
)
EDGE = "Microsoft Edge (Chromium-based)"
CVE_ID = re.compile(r"^CVE-\d{4}-\d{4,}$")
# Microsoft answers 500 rows a page (seen 2026-11-28; 4,333 CVEs of every kind were released in
# the 30 days to then, about 80% of them Mariner, which the query leaves out). Ten pages covers
# more than a whole unfiltered window; past that the oldest releases are not rated.
MAX_PAGES = 10


@dataclass(frozen=True)
class Rating:
    """Microsoft's own rating of a CVE, from the SUG API."""

    severity: str  # "Critical", "Important", ... or "" when not rated
    exploited: bool
    product: str  # the SUG ``tag``, e.g. "Microsoft Office Visio"
    released: datetime | None = None  # the SUG ``releaseDate``: when Microsoft first published it

    @property
    def keep(self) -> bool:
        return self.exploited or self.severity.casefold() == "critical"


@dataclass(frozen=True)
class Lookup:
    """The ratings one poll got. On a failed request, ``error`` says why and ``ratings`` hold the
    pages answered before it."""

    ratings: dict[str, Rating] = field(default_factory=dict)
    error: str | None = None
    requests: int = 0
    truncated: bool = False  # stopped at MAX_PAGES with pages left


def parse(body: bytes) -> list[ParsedItem]:
    """One item per CVE, dated by its first revision in the feed until ``apply_ratings`` dates it
    by Microsoft's release. ADV advisories and unrecognised titles are skipped."""
    revisions: dict[str, list[ParsedItem]] = {}
    for item in parse_rss(body):
        match = FEED_TITLE.match(" ".join(item.title.split()))
        if match and item.published is not None:
            revisions.setdefault(match["cve"], []).append(item)
    items = []
    for cve, found in revisions.items():
        newest = max(found, key=lambda i: i.published)
        first = min(i.published for i in found)
        match = FEED_TITLE.match(" ".join(newest.title.split()))
        name = match["name"]
        items.append(
            ParsedItem(
                guid=cve,
                link=newest.link,
                title=TITLE.format(name=name, cve=cve),
                summary_html="",  # the feed's description is a revision note, not a summary
                published=first,
                metadata={
                    "cve": cve,
                    "vendor": "Microsoft",
                    "product": EDGE if match["chromium"] else IMPACT.sub("", name),
                    "revised_at": newest.published.astimezone(UTC).isoformat(),
                },
            )
        )
    return items


def listed(item: ParsedItem) -> bool:
    """Whether the item's product is on the curated list of products people use."""
    cat = catalog.load()
    product = item.metadata.get("product", "")
    entry = cat.by_name(product) or cat.first_in(product)
    return bool(entry and entry.people_use)


def apply_ratings(
    items: list[ParsedItem], ratings: dict[str, Rating], *, released_after: datetime
) -> list[ParsedItem]:
    """Keep listed items that Microsoft released at or after ``released_after`` and rates
    Critical or reports exploited, dated by that release and carrying the rating."""
    kept = []
    for item in items:
        rating = ratings.get(item.metadata.get("cve", ""))
        if rating is None or not rating.keep or not listed(item):
            continue
        if rating.released is None or rating.released < released_after:
            continue  # an old flaw re-revised, not a new one
        metadata = dict(item.metadata, exploited=rating.exploited)
        if rating.severity:
            metadata["severity"] = rating.severity
        if rating.product and item.metadata.get("product") != EDGE:
            metadata["product"] = rating.product
        kept.append(replace(item, published=rating.released, metadata=metadata))
    return kept


def parse_ratings(body: bytes) -> dict[str, Rating]:
    """CVE -> rating from a SUG API response."""
    return parse_page(body)[0]


def parse_page(body: bytes) -> tuple[dict[str, Rating], str | None]:
    """CVE -> rating from one page of a SUG API response, and the next page's URL if any."""
    try:
        answer = json.loads(body)
        values = answer["value"]
    except (ValueError, TypeError, KeyError) as exc:
        raise ParseError(f"not an MSRC SUG answer: {type(exc).__name__}") from None
    if not isinstance(values, list):
        raise ParseError("not an MSRC SUG answer: value is not a list")
    ratings = {}
    for v in values:
        if not isinstance(v, dict) or not isinstance(v.get("cveNumber"), str):
            continue
        ratings[v["cveNumber"].strip()] = Rating(
            severity=_str(v.get("severity")),
            exploited=_str(v.get("exploited")).casefold() == "yes",
            product=_str(v.get("tag")),
            released=_date(v.get("releaseDate")),
        )
    next_link = answer.get("@odata.nextLink")
    return ratings, next_link if isinstance(next_link, str) and next_link else None


def window_filter(released_after: datetime, revised_since: datetime | None = None) -> str:
    """The OData filter for non-Mariner CVEs released since ``released_after`` (and revised since
    ``revised_since``): at most 3 terms, a count Microsoft was seen to accept."""
    terms = [f"releaseDate ge {_odata(released_after)}"]
    if revised_since is not None:
        terms.append(f"latestRevisionDate ge {_odata(revised_since)}")
    terms.append("isMariner eq false")
    return " and ".join(terms)


async def lookup(
    client: httpx.AsyncClient,
    policy: FetchPolicy,
    *,
    released_after: datetime,
    revised_since: datetime | None = None,
    sug: Source = MSRC_SUG,
) -> Lookup:
    """Ratings of the CVEs Microsoft released since ``released_after`` (and revised since
    ``revised_since``), following Microsoft's pages, at most ``MAX_PAGES`` requests. Never
    raises for a failed request or a bad answer: the Lookup carries the error."""
    url = f"{sug.endpoint}?$filter={quote(window_filter(released_after, revised_since), safe='')}"
    ratings: dict[str, Rating] = {}
    for page in range(MAX_PAGES):
        try:
            result = await fetch(client, replace(sug, endpoint=url), policy)
            found, next_link = parse_page(result.body or b'{"value": []}')
        except (FetchError, ParseError) as exc:
            return Lookup(ratings, error=str(exc), requests=page + 1)
        ratings.update(found)
        if next_link is None:
            return Lookup(ratings, requests=page + 1)
        if urlsplit(next_link).hostname != sug.host:
            return Lookup(ratings, error="next page off the SUG host", requests=page + 1)
        url = next_link
    return Lookup(ratings, requests=MAX_PAGES, truncated=True)


def _odata(when: datetime) -> str:
    return when.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def _date(value) -> datetime | None:
    if not isinstance(value, str):
        return None
    try:
        parsed = datetime.fromisoformat(value.strip())
    except ValueError:
        return None
    return parsed if parsed.tzinfo is not None else None


def _str(value) -> str:
    return value.strip() if isinstance(value, str) else ""
