"""The incident log's figures (#18): incident names, where incidents are placed on the globe, and
how many were recorded each day.

Rules (docs/wiki/design-direction.md, "Fifth direction: incident log"):
- An incident is named by a fixed template, its organisation plus a plain category ("1Password
  data breach"), never by a publisher's headline and never by the model. Every page uses this
  name, so it is computed here and sent with each event.
- An incident is placed where its affected organisation is based, never where an attack came
  from. Location comes only from structured data: the catalog's country for the organisation
  (its headquarters; for a product, its vendor's), else a country a source states in its own
  structured field (Ransomware.live's victim country). Headline text is never read for a place.
  Anything else is counted as not placed.
- Separately, an attacker link marks a state that a government has publicly attributed a named
  attacker group to (the catalog's threat actor ``country`` and ``attributed_by``), for every
  report in the period that names that group. It is not where an attack came from on a network,
  and a criminal group is never given a country: reports naming only such groups are counted as
  having no known origin.
- The log's incidents are the All tab's (storage.log_incidents): commentary never counts, and an
  attacker claim nobody else reported is not in it.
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
from datetime import UTC, date, datetime, time, timedelta
from functools import cache
from importlib import resources

import psycopg

from compromised import catalog, storage
from compromised.sources import REGISTRY

# What kind of incident each category is, in plain words, as the end of a name.
CATEGORY_NOUNS: dict[str, str] = {
    "data_breach": "data breach",
    "ransomware": "ransomware attack",
    "zero_day": "zero-day flaw",
    "active_exploitation": "flaw under attack",
    "vulnerability": "security flaw",
    "supply_chain": "supply chain attack",
    "malware": "malware attack",
    "espionage": "spying campaign",
    "credential_leak": "password leak",
    "cloud_security": "cloud security incident",
    "ai_security": "AI security incident",
    "research": "security research",
    "other": "security incident",
}
UNKNOWN_ORGANISATION = "organisation not named"
# How far back the first check reads the sources that are read back at all (30 days).
READ_BACK_DAYS = max(s.backfill_days or 0 for s in REGISTRY)


def incident_name(
    organization: str | None,
    category: str,
    status: str | None,
    *,
    title: str | None = None,
    release_kind: str | None = None,
    organization_confidence: str | None = "strong",
) -> str:
    """'<Organisation> <plain category>'. An attacker's unconfirmed claim says so ("... ransomware
    claim"); with no organisation, '<Category>, organisation not named'. Since #21 a release, or
    an incident whose organisation is named only weakly, is named by its own title (a release's
    fixed title, or the publisher's headline): the template would claim more than is known."""
    if title and (release_kind or organization_confidence != "strong"):
        return title
    noun = CATEGORY_NOUNS.get(category, CATEGORY_NOUNS["other"])
    if status == "claimed" and category == "ransomware":
        noun = "ransomware claim"
    if not organization or organization == "unknown":
        return f"{noun[0].upper()}{noun[1:]}, {UNKNOWN_ORGANISATION}"
    return f"{organization} {noun}"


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
    return IncidentRef(
        id=row["id"],
        name=incident_name(
            row["organization"],
            row["category"],
            row["status"],
            title=row.get("title"),
            release_kind=row.get("release_kind"),
            organization_confidence=row.get("organization_confidence"),
        ),
        published_at=row["published_at"],
    )


def places(conn: psycopg.Connection, *, now: datetime, days: int) -> Places:
    """Incidents published in the last ``days`` days, grouped by where they are placed."""
    since = now - timedelta(days=days)
    rows = storage.log_incidents(conn, since=since, until=now)
    by_country: dict[str, list[IncidentRef]] = {}
    unplaced = []
    for row in rows:
        country = country_of(row["organization_key"], row["source_country"])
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
    return Places(days=days, since=since, until=now, total=len(rows), places=out, unplaced=unplaced)


# What the attacker links count, in one sentence, sent with them.
ORIGIN_RULE = (
    "A red ring marks a country that a government has publicly linked a named attacker group to,"
    " for each report naming that group. Most reports name no group, and criminal groups are"
    " never given a country."
)


@dataclass(frozen=True)
class Actor:
    name: str
    attributed_by: str


@dataclass(frozen=True)
class Origin:
    country: str
    name: str
    lat: float
    lon: float
    count: int
    actors: list[Actor]  # by name
    incidents: list[IncidentRef]  # newest first


@dataclass(frozen=True)
class Origins:
    origins: list[Origin]  # most reports first, then by name
    unattributed: list[IncidentRef]  # reports naming only groups with no attributed state


def origins(conn: psycopg.Connection, *, now: datetime, days: int) -> Origins:
    """Reports published in the last ``days`` days that name an attacker group, grouped by the
    state a government has attributed the group to (module doc)."""
    since = now - timedelta(days=days)
    known = {
        a.name.casefold(): a
        for a in catalog.load().threat_actors
        if a.country and a.country in countries()
    }
    by_country: dict[str, tuple[list[IncidentRef], dict[str, Actor]]] = {}
    unattributed = []
    for row in storage.actor_incidents(conn, since=since, until=now):
        linked = [known[n.casefold()] for n in row["threat_actors"] if n.casefold() in known]
        if not linked:
            unattributed.append(_ref(row))
            continue
        for code in dict.fromkeys(a.country for a in linked):
            refs, actors = by_country.setdefault(code, ([], {}))
            refs.append(_ref(row))
            for a in linked:
                if a.country == code:
                    actors[a.name] = Actor(name=a.name, attributed_by=a.attributed_by)
    out = [
        Origin(
            country=c.code,
            name=c.name,
            lat=c.lat,
            lon=c.lon,
            count=len(refs),
            actors=sorted(actors.values(), key=lambda a: a.name),
            incidents=refs,
        )
        for c, (refs, actors) in ((countries()[k], v) for k, v in by_country.items())
    ]
    out.sort(key=lambda o: (-o.count, o.name))
    return Origins(origins=out, unattributed=unattributed)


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
    today = now.astimezone(UTC).date()
    first = today - timedelta(days=days - 1)
    start = datetime.combine(first, time(), tzinfo=UTC)
    end = datetime.combine(today + timedelta(days=1), time(), tzinfo=UTC)
    began = storage.first_fetch_at(conn)
    first_tracked = began.astimezone(UTC).date() - timedelta(days=READ_BACK_DAYS) if began else None
    by_day: dict[date, list[IncidentRef]] = {}
    for row in storage.log_incidents(conn, since=start, until=end):
        by_day.setdefault(row["published_at"].astimezone(UTC).date(), []).append(_ref(row))
    out = []
    for n in range(days):
        day = first + timedelta(days=n)
        refs = by_day.get(day, [])
        tracked = bool(refs) or (first_tracked is not None and day >= first_tracked)
        out.append(Day(date=day, tracked=tracked, count=len(refs), incidents=refs))
    return Days(first_tracked_day=first_tracked, days=out)
