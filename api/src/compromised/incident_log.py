"""The incident log's figures (#18): where incidents are placed on the globe, and how many were
recorded each day.

Rules (docs/wiki/design-direction.md, "Fifth direction: incident log"):
- An incident is named by its headline (#22: the earliest publisher's own words, or a fixed
  template for a structured entry or a release), never "<organisation> <category>".
- An incident is placed where its first evidenced victim is based, never where an attack came
  from. Location comes only from structured data: the catalog's country for the organisation
  (its headquarters; for a product, its vendor's), else a country a source states in its own
  structured field (Ransomware.live's victim country). Headline text is never read for a place.
  Anything else is counted as not placed.
- The log's incidents are those counted as an organisation hit (storage.hit_incidents, #22): an
  incident with an evidenced victim, on the All tab, reported by more than an attacker. The
  globe, the calendar and "Companies hit most" count exactly these, over one period
  (widgets.period: whole UTC days ending today), so every total is the sum of its parts.
- Days are UTC calendar days of an incident's ``published_at``, the time its earliest source
  published it: the day it first became public, which does not move as later reports join.
- Tracking began ``READ_BACK_DAYS`` before the first check of any source: on that check the
  structured sources are read back that far (their ``backfill_days``), and the press feeds
  carry less. Not from the oldest story held, because a press feed's first check can carry a
  story months old, which would make months of empty days look tracked. A day holding an
  incident is always tracked.
"""

import json
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from functools import cache
from importlib import resources

import psycopg

from compromised import catalog, storage, widgets
from compromised.sources import REGISTRY

# How far back the first check reads the sources that are read back at all (30 days).
READ_BACK_DAYS = max(s.backfill_days or 0 for s in REGISTRY)


@dataclass(frozen=True)
class Country:
    code: str
    name: str
    lat: float
    lon: float


@cache
def countries() -> dict[str, Country]:
    raw = json.loads(
        resources.files("compromised").joinpath("data", "places.json").read_text("utf-8")
    )
    return {code: Country(code=code, **c) for code, c in raw["countries"].items()}


def country_of(organization_key: str | None, source_country: str | None) -> Country | None:
    """Where an incident's organisation is based, from structured data only (module doc)."""
    entry = catalog.load().by_key(organization_key) if organization_key else None
    for code in (entry.country if entry else "", (source_country or "").strip().upper()):
        if code and code in countries():
            return countries()[code]
    return None


@dataclass(frozen=True)
class IncidentRef:
    id: int
    name: str
    published_at: datetime


@dataclass(frozen=True)
class Place:
    country: str
    name: str
    lat: float
    lon: float
    count: int
    incidents: list[IncidentRef]  # newest first


@dataclass(frozen=True)
class Places:
    days: int
    since: datetime
    until: datetime
    total: int
    places: list[Place]  # most incidents first, then by name
    unplaced: list[IncidentRef]


def _ref(row: dict) -> IncidentRef:
    return IncidentRef(id=row["id"], name=row["title"], published_at=row["published_at"])


def places(conn: psycopg.Connection, *, now: datetime, days: int) -> Places:
    """Incidents of the last ``days`` days (widgets.period), grouped by where they are placed."""
    since, until = widgets.period(now, days)
    rows = storage.hit_incidents(conn, since=since, until=until)
    by_country: dict[str, list[IncidentRef]] = {}
    unplaced = []
    for row in rows:
        country = country_of(row["victim_key"], row["source_country"])
        if country is None:
            unplaced.append(_ref(row))
        else:
            by_country.setdefault(country.code, []).append(_ref(row))
    out = [
        Place(
            country=c.code,
            name=c.name,
            lat=c.lat,
            lon=c.lon,
            count=len(refs),
            incidents=refs,
        )
        for c, refs in ((countries()[code], refs) for code, refs in by_country.items())
    ]
    out.sort(key=lambda p: (-p.count, p.name))
    return Places(
        days=days, since=since, until=until, total=len(rows), places=out, unplaced=unplaced
    )


@dataclass(frozen=True)
class Day:
    date: date
    tracked: bool  # False before tracking began, unless an incident was recorded that day
    count: int
    incidents: list[IncidentRef]  # newest first


@dataclass(frozen=True)
class Days:
    first_tracked_day: date | None  # None until any source has been checked
    days: list[Day]  # oldest first, ending today (UTC)


def per_day(conn: psycopg.Connection, *, now: datetime, days: int) -> Days:
    """Incidents recorded on each of the last ``days`` UTC days, today included."""
    start, end = widgets.period(now, days)
    first = start.date()
    began = storage.first_fetch_at(conn)
    first_tracked = began.astimezone(UTC).date() - timedelta(days=READ_BACK_DAYS) if began else None
    by_day: dict[date, list[IncidentRef]] = {}
    for row in storage.hit_incidents(conn, since=start, until=end):
        by_day.setdefault(row["published_at"].astimezone(UTC).date(), []).append(_ref(row))
    out = []
    for n in range(days):
        day = first + timedelta(days=n)
        refs = by_day.get(day, [])
        tracked = bool(refs) or (first_tracked is not None and day >= first_tracked)
        out.append(Day(date=day, tracked=tracked, count=len(refs), incidents=refs))
    return Days(first_tracked_day=first_tracked, days=out)
