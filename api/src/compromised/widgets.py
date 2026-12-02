"""Figures behind the homepage widgets (#15). Read-only: every figure is derived from stored data
when it is asked for, so it can never drift from what it counts.

- Exploited flaws by month: entries added to the whole CISA KEV catalog per calendar month (UTC),
  from the catalog the worker last fetched (storage ``kev_catalog_entries``), not from feed
  events, which hold only the last 30 days.
- The spike rule (``SPIKE_RULE``), applied here so the API and the chart agree.
- Recently exploited: the newest catalog entries in a product on the "people use" list.
- Most reported organisations ("Companies hit most"): distinct incidents per evidenced victim
  over the last 30 days (pipeline.scope.HIT_RULE, #21, #22).
- Hit counts (#22): incidents with an evidenced victim per UTC day over a period, with their
  total. "The last N days" means one thing for every figure (``period``): N whole UTC calendar
  days ending today, so the total, the days and "Companies hit most" count the same incidents.
- The monthly chart's date basis (``DATE_BASIS``): the day CISA added a flaw to its catalog,
  not the day exploitation began.

Trending belongs to ticket #10. The sector and service-outage chart views wait for the owner's
confirmation and are not built.
"""

import math
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, time, timedelta

import psycopg

from compromised import catalog, storage
from compromised.pipeline.extractor import from_structured

SPIKE_RULE = (
    "A month is a spike when its count is at least one standard deviation (population) above"
    " the average of the months shown, provided at least three months are shown and they are"
    " not all equal."
)
DATE_BASIS = "cisa_date_added"
DATE_BASIS_LABEL = (
    "Counted by the date CISA added each flaw to its Known Exploited Vulnerabilities catalog,"
    " not the date exploitation began."
)
NOTABLE_PER_MONTH = 3
RECENTLY_EXPLOITED = 5
MOST_REPORTED = 5
MOST_REPORTED_DAYS = 30


@dataclass(frozen=True)
class Notable:
    cve: str
    title: str  # the weakness: CISA's name without the vendor and product it starts with
    name: str  # CISA's vulnerabilityName, unchanged
    organization: str  # the product as the feed names it (catalog name, else CISA's product)
    people_use: bool  # the product is on the curated "people use" list
    ransomware: bool  # CISA marks it as known to be used in ransomware campaigns


@dataclass(frozen=True)
class Month:
    month: str  # "YYYY-MM"
    count: int
    spike: bool
    notable: list[Notable] = field(default_factory=list)  # spike months only


@dataclass(frozen=True)
class CatalogInfo:
    version: str | None
    declared_count: int | None  # what the catalog says its size is
    entries: int  # entries kept from it
    fetched_at: datetime


@dataclass(frozen=True)
class History:
    months: list[Month]  # oldest first; empty until a catalog has been fetched
    catalog: CatalogInfo | None


def spikes(counts: list[int]) -> list[bool]:
    """``SPIKE_RULE`` for each count, in order."""
    n = len(counts)
    if n < 3:
        return [False] * n
    mean = sum(counts) / n
    sd = math.sqrt(sum((c - mean) ** 2 for c in counts) / n)
    if sd == 0:
        return [False] * n
    # A tiny tolerance so a month exactly on the threshold is not lost to rounding.
    return [c >= mean + sd - 1e-9 for c in counts]


def exploitation_history(conn: psycopg.Connection, *, now: datetime, months: int = 12) -> History:
    """The last ``months`` calendar months up to and including the current one, with zeros for
    months that had no additions, each marked by the spike rule over those months."""
    info = storage.kev_catalog_info(conn)
    if info is None:
        return History(months=[], catalog=None)
    last = date(now.year, now.month, 1)
    starts = [_add_months(last, -i) for i in reversed(range(months))]
    counts = storage.kev_monthly_counts(conn, starts[0], last)
    values = [counts.get(m, 0) for m in starts]
    out = []
    for start, count, spike in zip(starts, values, spikes(values), strict=True):
        notable = _notable(conn, start) if spike else []
        out.append(Month(month=start.strftime("%Y-%m"), count=count, spike=spike, notable=notable))
    return History(months=out, catalog=CatalogInfo(**info))


def short_title(name: str, vendor: str, product: str) -> str:
    """CISA names a flaw "<vendor> <product> <weakness>"; beside the organisation, the weakness
    is enough (and keeps the chart's tooltip short). A name in another shape is kept whole."""
    for prefix in (f"{vendor} {product} ", f"{vendor} "):
        if vendor and name.startswith(prefix) and len(name) > len(prefix):
            return name[len(prefix) :]
    return name


def _notable(conn: psycopg.Connection, month: date) -> list[Notable]:
    """A spike month's entries in a product people use or known to be used by ransomware,
    newest added first, at most ``NOTABLE_PER_MONTH``."""
    out = []
    for e in storage.kev_entries(conn, since=month, before=_add_months(month, 1)):
        affected = from_structured(e["product"], e["vendor"])
        people_use = bool(affected and affected.people_use)
        if not (people_use or e["known_ransomware_use"]):
            continue
        out.append(
            Notable(
                cve=e["cve"],
                title=short_title(e["name"], e["vendor"], e["product"]),
                name=e["name"],
                organization=affected.name if affected else e["vendor"],
                people_use=people_use,
                ransomware=e["known_ransomware_use"],
            )
        )
        if len(out) == NOTABLE_PER_MONTH:
            break
    return out


@dataclass(frozen=True)
class ExploitedFlaw:
    cve: str
    product: str  # as the feed names it (the catalog's name)
    logo_key: str | None
    domain: str | None  # the catalog's web address for its logo (#20); None when not known
    added_on: date  # dateAdded: when CISA listed it as exploited


def recently_exploited(conn: psycopg.Connection, limit: int = RECENTLY_EXPLOITED) -> list:
    """The newest KEV entries whose product is on the "people use" list, newest first."""
    out = []
    for e in storage.kev_entries(conn):
        affected = from_structured(e["product"], e["vendor"])
        if not (affected and affected.people_use):
            continue
        out.append(
            ExploitedFlaw(
                cve=e["cve"],
                product=affected.name,
                logo_key=affected.logo,
                domain=catalog.load().domain_for(affected.key),
                added_on=e["date_added"],
            )
        )
        if len(out) == limit:
            break
    return out


@dataclass(frozen=True)
class OrganisationCount:
    name: str
    key: str | None  # catalog key, when the organisation is in the catalog
    logo_key: str | None
    count: int  # distinct events naming it in the window


def period(now: datetime, days: int) -> tuple[datetime, datetime]:
    """ "The last ``days`` days" as every figure counts it (#22): ``days`` whole UTC calendar
    days ending with today, as [since, until). Before #22 the most-reported widget counted the
    last 30 x 24 hours while the incident log's calendar counted calendar days, so a headline
    total and the sum of a breakdown could differ by the incidents of a part-day."""
    today = now.astimezone(UTC).date()
    since = datetime.combine(today - timedelta(days=days - 1), time(), tzinfo=UTC)
    return since, datetime.combine(today + timedelta(days=1), time(), tzinfo=UTC)


def most_reported(
    conn: psycopg.Connection,
    *,
    now: datetime,
    days: int = MOST_REPORTED_DAYS,
    limit: int = MOST_REPORTED,
) -> list[OrganisationCount]:
    """Evidenced victims (pipeline.roles) named in the most distinct incidents of the period.

    Only incidents counted as an organisation hit (pipeline.scope.HIT_RULE, #22): an incident on
    the main feed, reported by more than an attacker, whose sources' own words or structured
    fields say the organisation was breached, attacked or hit. A product's maker, a reporter or
    an organisation merely mentioned never counts. Ties go to the organisation with the more
    recent incident. The period is ``period(now, days)``.
    """
    since, until = period(now, days)
    rows = storage.events_per_organisation(conn, since=since, until=until, limit=limit)
    return [OrganisationCount(**r) for r in rows]


@dataclass(frozen=True)
class HitDay:
    date: date
    count: int
    incidents: list[int]  # event ids, newest first


@dataclass(frozen=True)
class HitCounts:
    since: datetime
    until: datetime
    total: int  # always the sum of the days' counts
    days: list[HitDay]  # oldest first, ending today


def hit_counts(conn: psycopg.Connection, *, now: datetime, days: int) -> HitCounts:
    """Incidents with an evidenced victim on each UTC day of the period, by the day their
    earliest source published them, and their total. The globe's places and the calendar must
    count exactly these (storage.hit_incidents)."""
    since, until = period(now, days)
    by_day: dict[date, list[int]] = {}
    for row in storage.hit_incidents(conn, since=since, until=until):
        by_day.setdefault(row["published_at"].astimezone(UTC).date(), []).append(row["id"])
    out = [
        HitDay(date=d, count=len(by_day.get(d, [])), incidents=by_day.get(d, []))
        for d in (since.date() + timedelta(days=n) for n in range(days))
    ]
    return HitCounts(since=since, until=until, total=sum(d.count for d in out), days=out)


def _add_months(month: date, n: int) -> date:
    index = month.year * 12 + month.month - 1 + n
    return date(index // 12, index % 12 + 1, 1)
