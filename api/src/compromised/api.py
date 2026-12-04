"""Read-only JSON API, versioned under /v1."""

import json
import os
import re
from collections.abc import Callable
from contextlib import asynccontextmanager
from dataclasses import asdict, dataclass
from datetime import UTC, date, datetime, time, timedelta
from enum import StrEnum
from time import monotonic as system_monotonic
from typing import Annotated, Literal

from fastapi import FastAPI, HTTPException, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from psycopg_pool import ConnectionPool
from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    PlainSerializer,
    StrictInt,
    StrictStr,
    ValidationError,
)
from starlette.concurrency import run_in_threadpool

from compromised import (
    account_api,
    accounts,
    catalog,
    config,
    engagement,
    health,
    incident_log,
    matching,
    reactions,
    shares,
    storage,
    substance,
    team_api,
    widgets,
)
from compromised.api_text import tidy_excerpt
from compromised.http_guards import HttpGuards
from compromised.logs import AccessLog
from compromised.pipeline import scope, verifier
from compromised.pipeline.classifier import CATEGORIES
from compromised.pipeline.roles import EVENT_TYPES
from compromised.pipeline.scope import TABS
from compromised.ratelimit import Budgets, RateLimit
from compromised.sources import REGISTRY, TIER_WEIGHT, Tier, by_id
from compromised.storage import lookup as lookup_storage
from compromised.storage import search as search_storage

# The periods the most-reported widget takes (#18: the incident log's sidebar, like its globe).
MOST_REPORTED_PERIODS = (7, 30, 90)
# Query values accepted for ?tab=, one per feed tab.
TabId = StrEnum("TabId", {tab_id: tab_id for tab_id in TABS})
DEFAULT_TAB = TabId("all")
# Query values accepted by the search filters. Trending is a ranking, not a filter.
FilterTabId = StrEnum("FilterTabId", {t: t for t in TABS if t != "trending"})
CategoryId = StrEnum("CategoryId", {c: c for c in CATEGORIES})
SourceId = StrEnum("SourceId", {s.id: s.id for s in REGISTRY})
StatusId = StrEnum("StatusId", {s: s for s in verifier.STATUS_NAMES})

UtcTimestamp = Annotated[
    datetime,
    PlainSerializer(
        lambda d: d.astimezone(UTC).isoformat().replace("+00:00", "Z"), return_type=str
    ),
]


class ImageOut(BaseModel):
    """The image a publisher put in its own feed. The browser loads it from the publisher with
    no referrer and credits the publisher; our servers never fetch or store it."""

    url: str
    publisher: str


class SourceOut(BaseModel):
    record_id: int
    publisher: str
    url: str
    headline: str
    excerpt: str
    published_at: UtcTimestamp
    # A post steps through its sources (#19): each source's own feed image (None when off,
    # absent, or an attacker claim) and whether it is an attacker claim (then never a photo).
    image: ImageOut | None
    claim: bool


class TrustOut(BaseModel):
    """Verification status, its reader-facing label, the 0-100 score and the publishers the
    score counted. Always sent and shown together: the score never stands alone."""

    status: str  # confirmed | reported | claimed | investigating | disputed
    label: str
    score: int
    sources: list[str]


class ReleaseOut(BaseModel):
    """A vendor's patch release or a same-day batch of exploited flaws holding two or more flaws
    (#21, pipeline.batches); each flaw is one of the event's sources and its CVE is in ``cves``."""

    kind: str  # "patch_release" (Microsoft) or "exploited_list" (CISA KEV)
    summary: str  # one line from counts, e.g. "33 flaws rated critical by Microsoft, ..."


class RoleOut(BaseModel):
    """One role in an incident (#22) with the evidence for it: the source record and its
    publisher, and the record's own words (``field`` None) or a structured field's value."""

    name: str
    key: str | None  # catalog key, when the organisation or product is in the catalog
    record_id: int | None
    publisher: str | None
    evidence: str
    field: str | None  # "victim", "product" or "vendor" for a structured source's field


class RolesOut(BaseModel):
    # The organisations a source's words or fields say were breached, attacked or hit. Empty
    # unless there is such evidence; never filled from a mention alone.
    victims: list[RoleOut]
    products: list[RoleOut]  # the software or service involved
    vendors: list[RoleOut]  # who maintains it
    reporters: list[RoleOut]  # who discovered or described it (not the publisher)


class BasisOut(BaseModel):
    kind: Literal["data_type", "audience", "customer_data", "flaw"]
    value: str
    label: str
    evidence: str
    record_id: int | None
    publisher: str | None


class VerdictOut(BaseModel):
    """For a customer of the affected organisation in general; never about one reader."""

    level: Literal["act_now", "worth_checking", "not_enough_known", "no_action"]
    label: str
    reason: str
    ai_assisted: bool
    caution: str  # always shown with it; says whether the model or the rules assessed it
    basis: list[BasisOut]
    floor: Literal["act_now", "worth_checking"] | None
    generated_at: UtcTimestamp
    model: str | None


class ProgressOut(BaseModel):
    done: list[str]
    done_count: int
    total: int
    handled: bool


class FirstStepOut(BaseModel):
    id: str
    title: str


class EventOut(BaseModel):
    id: int
    # The incident's displayed headline (#22): the specific event in a publisher's own words,
    # the earliest source's headline; a fixed template only for a structured source's entry and
    # a patch release or exploited-flaw batch (#21). Never "<organisation> <category>". Show
    # the organisation and the type beside it, from ``roles`` and ``event_type``.
    headline: str
    # The same value as ``headline``, kept for existing clients.
    title: str
    published_at: UtcTimestamp
    first_seen_at: UtcTimestamp
    category: str
    category_label: str
    commentary: bool
    affected_organization: str  # "unknown" when no organization is known
    organization_key: str | None
    # The vendor of the affected product (Microsoft for Windows), from the alias catalog; None
    # when the organization is not a vendor's product. Watching a vendor matches its products.
    organization_vendor: str | None
    # The web address whose logo readers know for the organisation, from the alias catalog
    # (#20): a bare hostname the web app asks the logo service for. None when not in the catalog
    # or not known with confidence.
    organization_domain: str | None
    logo_key: str | None
    tabs: list[str]
    summary: str | None  # plain-language summary written by the model; show as "AI summary"
    action_line: str | None  # only when a source states the action
    enrichment: str  # "ai" when the model's reply was accepted, "rules" otherwise
    source_count: int
    sources: list[SourceOut]  # earliest first; the first one's headline is the title
    trust: TrustOut | None  # None for commentary (not an incident) or before first assessment
    image: ImageOut | None  # the earliest source's feed image; None when off or absent
    # A press or official source says, in its own words, that the incident is being
    # investigated (verifier.under_investigation); never for a disputed event (#19).
    investigating: bool
    cves: list[str]  # every CVE identifier the sources name, sorted
    threat_actors: list[str]  # groups a source names or a claim source credits
    attack_vector: str | None  # how the attack worked, when a source says; None if not identified
    # Incident quality (#21). "strong": the organisation is the one hit; "weak": named only
    # incidentally (a platform, a region, a tag inside another name, the model's guess), so name
    # the incident by its title (the publisher's headline), not "<organisation> <category>".
    # None when no organisation is known.
    organization_confidence: str | None
    # Counted by "Companies hit most", the globe and the calendar (scope.HIT_RULE): since #22, an
    # incident with at least one evidenced victim (``roles.victims``).
    organization_hit: bool
    release: ReleaseOut | None
    # Incident truth (#22). What kind of event this is (pipeline.roles.EVENT_TYPES), separate from
    # its topic (``category``); research, announcements, legal or policy news and commentary are
    # not incidents and appear in no incident view or count.
    event_type: str
    event_type_label: str
    is_incident: bool
    roles: RolesOut
    # Real counts (compromised.engagement; docs/api-incident-substance.md): page views counted by
    # POST /v1/events/{id}/view, and signed-in readers' reactions per kind (compromised.reactions,
    # every kind present).
    views: int
    reactions: dict[str, int]
    # One plain verdict for a customer of the affected organisation (pipeline.verdict); None for
    # what is not an incident.
    verdict: VerdictOut | None
    # What a feed card shows under the verdict (overnight audit 2026-12-02): the first general
    # step, as on the incident page; None where the page has no general guidance.
    first_step: FirstStepOut | None
    # Written by fixed rules, not AI, for an entry of CISA's catalog of exploited flaws
    # (pipeline.plain_words): a plain sentence, and the catalog's stock advice in plain words.
    # None for everything else. Show ``summary`` (AI) when present, else ``plain_summary``.
    plain_summary: str | None
    action_plain: str | None
    # What ``published_at`` is: "listed" when the earliest source is CISA's catalog of exploited
    # flaws (the date CISA added it, not when the flaw was first reported), else "reported".
    date_kind: Literal["listed", "reported"]


class SourceAdviceOut(BaseModel):
    """What a source says to do, and where it says so. Shown before general guidance."""

    text: str
    plain: str | None  # the same advice in plain words by fixed rules, when they have it
    publisher: str | None
    record_id: int | None
    url: str | None


class GuidanceStepOut(BaseModel):
    id: str
    title: str
    detail: str
    why: str
    effort: str
    kind: Literal["action", "note"]  # a note is something to know, shown without a tick box
    source_url: str
    source_name: str
    done_by: int = 0  # readers who ticked it on this incident: a count only


class PlaybookOut(BaseModel):
    id: str
    title: str


class GuidanceOut(BaseModel):
    """General advice for this kind of incident from reviewed playbooks (pipeline.guidance);
    never written by the model, which may only choose and order the steps and fill two names."""

    kind: Literal["general"]
    ai_assisted: bool
    reviewed: bool
    reviewer: str | None
    caution: str  # always shown with the steps
    playbook: PlaybookOut
    steps: list[GuidanceStepOut]
    generated_at: UtcTimestamp
    model: str | None


class DataTypeOut(BaseModel):
    id: str
    label: str
    evidence: str
    record_id: int | None
    publisher: str | None


class StatedOut(BaseModel):
    value: str
    label: str
    evidence: str | None  # the source's words; None when not stated
    record_id: int | None
    publisher: str | None


class ImpactOut(BaseModel):
    """What was involved and who is affected (pipeline.impact): no evidence, no value."""

    data_types: list[DataTypeOut]
    audience: (
        StatedOut  # customers | individuals | employees | product_users | company_only | unknown
    )
    customer_data: StatedOut  # yes | no | not_stated


class IncidentBriefOut(BaseModel):
    id: int
    headline: str
    published_at: UtcTimestamp
    event_type: str
    event_type_label: str


class OrganisationRefOut(BaseModel):
    name: str
    key: str | None


class OrganisationHistoryOut(BaseModel):
    organisation: OrganisationRefOut
    count: int  # other incidents where it is the victim, or the product or vendor of a flaw
    recent: list[IncidentBriefOut]  # newest first, at most 5


class SharedOut(BaseModel):
    kind: Literal["product", "cve", "threat_actor"]
    value: str


class RelatedOut(IncidentBriefOut):
    shared: SharedOut


class CountryOut(BaseModel):
    code: str  # ISO 3166-1 alpha-2
    name: str


class EventDetailOut(EventOut):
    """One event for its own page (#11): everything the feed sends, and what makes the page worth
    opening (docs/api-incident-substance.md)."""

    my_reactions: list[str] | None  # the signed-in reader's; None when signed out
    progress: ProgressOut | None  # the signed-in reader's ticked steps; None when signed out
    source_advice: SourceAdviceOut | None
    guidance: GuidanceOut | None
    impact: ImpactOut
    organisation_history: OrganisationHistoryOut | None
    related: list[RelatedOut]
    organisation_country: CountryOut | None


class ScoredSourceOut(BaseModel):
    name: str
    tier: str
    weight: int


class TrendingRuleOut(BaseModel):
    """Trending's recency decay: each source adds 0.5 ^ (hours since its report / half-life)."""

    window_hours: int
    half_life_hours: int


class ScoringOut(BaseModel):
    """The confidence formula's numbers, as the code uses them ("How we score")."""

    claim_only: int
    one_outlet: int
    per_extra_outlet: int
    press_cap: int
    official: int
    official_and_press: int
    disputed: int
    sources: list[ScoredSourceOut]
    trending: TrendingRuleOut


class TabOut(BaseModel):
    id: str
    label: str


class EventPageOut(BaseModel):
    events: list[EventOut]
    next_cursor: str | None


class FilterOptionOut(BaseModel):
    id: str
    label: str


class FiltersOut(BaseModel):
    """The values each search filter accepts, with reader-facing labels."""

    tabs: list[FilterOptionOut]
    categories: list[FilterOptionOut]
    sources: list[FilterOptionOut]
    statuses: list[FilterOptionOut]


class SourceHealthOut(BaseModel):
    id: str
    name: str
    tier: str
    interval_seconds: int
    state: str  # pending | ok | failing | stale
    last_attempt_at: UtcTimestamp | None
    last_success_at: UtcTimestamp | None
    consecutive_failures: int


class StatusOut(BaseModel):
    status: str  # starting | live | degraded | down
    last_success_at: UtcTimestamp | None
    sources: list[SourceHealthOut]


class NotableOut(BaseModel):
    cve: str
    title: str  # the weakness, without the vendor and product CISA puts first
    name: str  # CISA's full vulnerabilityName
    organization: str
    people_use: bool
    ransomware: bool  # CISA: known to be used in ransomware campaigns


class MonthOut(BaseModel):
    month: str  # "YYYY-MM"
    count: int  # entries added to the KEV catalog that month (UTC)
    spike: bool  # by spike_rule, over the months returned
    notable: list[NotableOut]  # spike months only, at most three, newest first


class KevCatalogOut(BaseModel):
    version: str | None
    declared_count: int | None  # the size the catalog states for itself
    entries: int  # entries kept from it
    fetched_at: UtcTimestamp


class ExploitedByMonthOut(BaseModel):
    months: list[MonthOut]  # oldest first; empty until the catalog has been fetched
    spike_rule: str
    # What a month's count is dated by (#22): "cisa_date_added", the day CISA added the flaw to
    # its catalog, not when exploitation began. Show ``date_basis_label`` with the chart.
    date_basis: str
    date_basis_label: str
    catalog: KevCatalogOut | None


class ExploitedFlawOut(BaseModel):
    cve: str
    product: str
    logo_key: str | None
    domain: str | None  # the product's web address for its logo (#20), from the catalog
    added_on: date  # the day CISA listed it as exploited


class RecentlyExploitedOut(BaseModel):
    items: list[ExploitedFlawOut]


class OrganisationOut(BaseModel):
    name: str
    key: str | None
    logo_key: str | None
    domain: str | None  # its web address for its logo (#20), from the catalog
    count: int  # distinct incidents in the window in which it is an evidenced victim


class IncidentRefOut(BaseModel):
    id: int
    name: str
    published_at: UtcTimestamp


class PlaceOut(BaseModel):
    country: str  # ISO 3166-1 alpha-2
    name: str
    lat: float  # the country's representative point (data/places.json), not a city
    lon: float
    count: int
    incidents: list[IncidentRefOut]  # newest first


class PlacesOut(BaseModel):
    """Where the log's incidents in a period are placed: by where the affected organisation is
    based, from structured data only. Never where an attack came from."""

    days: int
    since: UtcTimestamp
    until: UtcTimestamp
    total: int  # every incident in the period, placed or not
    places: list[PlaceOut]  # most incidents first
    unplaced: int  # incidents with no known location: counted, never guessed
    unplaced_incidents: list[IncidentRefOut]
    # What is counted, in one sentence (#21, scope.HIT_RULE).
    rule: str


class DayOut(BaseModel):
    date: date  # a UTC calendar day
    tracked: bool  # False before tracking began (a day holding an incident is always tracked)
    count: int
    incidents: list[IncidentRefOut]  # newest first


class DaysOut(BaseModel):
    """The log's incidents per UTC day, by the day their earliest source published them."""

    first_tracked_day: date | None  # the first check's day, less the 30 days it reads back
    days: list[DayOut]  # oldest first, ending today
    # What is counted, in one sentence (#21, scope.HIT_RULE).
    rule: str


class MostReportedOut(BaseModel):
    window_days: int
    # The window counted (#22, widgets.period): whole UTC days, [since, until).
    since: UtcTimestamp
    until: UtcTimestamp
    items: list[OrganisationOut]
    # What is counted, in one sentence for the widget's explanation (#21, scope.HIT_RULE).
    rule: str


MAX_LOOKUP_NAMES = 20
MAX_NAME_LENGTH = 100


class LookupIn(BaseModel):
    """What the lookup accepts: names only. Any other field is refused, so the request can
    never carry anything else about the reader."""

    model_config = ConfigDict(extra="forbid")
    names: list[Annotated[StrictStr, Field(max_length=MAX_NAME_LENGTH)]] = Field(
        min_length=1, max_length=MAX_LOOKUP_NAMES
    )


class ViewIn(BaseModel):
    """A view: the reader's User-Agent, only to leave out bots; never stored or logged."""

    model_config = ConfigDict(extra="forbid")
    agent: Annotated[StrictStr, Field(max_length=engagement.MAX_AGENT)] | None = None


NO_STORE = {"Cache-Control": "no-store"}
MAX_GIVEN_SERVICES = 50


class GivenServiceIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    key: Annotated[StrictStr, Field(min_length=1, max_length=100)] | None = None
    name: Annotated[StrictStr, Field(min_length=1, max_length=MAX_NAME_LENGTH)] | None = None


class ForServicesIn(BaseModel):
    """The signed-out "for you" feed's request: services only, and paging."""

    model_config = ConfigDict(extra="forbid")
    services: list[GivenServiceIn] = Field(min_length=1, max_length=MAX_GIVEN_SERVICES)
    limit: Annotated[int, Field(ge=1, le=storage.MAX_PAGE_SIZE)] = 20
    cursor: Annotated[StrictStr, Field(max_length=200)] | None = None


FOR_SERVICES_REFUSED = (
    f'Send JSON {{"services": [{{"key": ...}} or {{"name": ...}}]}} with 1 to'
    f" {MAX_GIVEN_SERVICES} services, names at most {MAX_NAME_LENGTH} characters."
)


@dataclass(frozen=True)
class GivenService:
    """A service a signed-out reader sent with one request; never stored."""

    key: str | None
    name: str
    id: None = None

    @property
    def interest(self) -> matching.Interest:
        if self.key:
            return matching.interest_in(key=self.key)
        return matching.interest_in(name=self.name)


class ReportIn(BaseModel):
    """A reader's report of a problem with an incident (#23): the event, one reason from a fixed
    set, and an optional short note. Any other field is refused, so a report can carry nothing
    else about the reader."""

    model_config = ConfigDict(extra="forbid")
    event_id: StrictInt
    reason: Literal["wrong_organisation", "wrong_details", "duplicate", "not_an_incident", "other"]
    note: Annotated[StrictStr, Field(max_length=500)] | None = None


class MatchOut(BaseModel):
    key: str | None  # the catalog key; None for a name only the stored events use
    name: str
    logo_key: str | None


class LookupResultOut(BaseModel):
    name: str  # as the reader typed it, tidied
    match: MatchOut | None  # None: the name matches nothing we know
    events: list[EventOut]  # newest first, within the window


class LookupOut(BaseModel):
    window_days: int
    results: list[LookupResultOut]


class CatalogNameOut(BaseModel):
    # The catalog key, or "log:<name slug>" for an organisation known only from its incidents
    # (stable, for list keys; add such a service by ``name``, not by key).
    key: str
    name: str
    aliases: list[str]  # other names it is known by
    logo_key: str | None
    # The web address the logo service is asked for its logo by; None when not known with
    # confidence. For an organisation known only from its incidents, only a hand-checked one
    # (catalog "domains_by_name"), never one guessed from the name.
    domain: str | None
    # On the catalog's "people use" list; the catalog part of the list is ordered by it, people
    # use first, so a picker can lead with consumer services.
    people_use: bool
    # Not in the catalog: an organisation with an evidenced incident (a victim the feed shows).
    from_incidents: bool


class CatalogNamesOut(BaseModel):
    names: list[CatalogNameOut]


class HitDayOut(BaseModel):
    date: date  # a UTC calendar day
    count: int
    incidents: list[int]  # event ids, newest first


class HitCountsOut(BaseModel):
    """Incidents with an evidenced victim per UTC day (#22). ``total`` is always the sum of the
    days' counts; the globe, the calendar and "Companies hit most" count from the same set."""

    days_requested: int
    since: UtcTimestamp
    until: UtcTimestamp
    total: int
    days: list[HitDayOut]  # oldest first, ending today
    rule: str


LOOKUP_REFUSED = (
    f'Send JSON {{"names": [...]}} with 1 to {MAX_LOOKUP_NAMES} names,'
    f" each at most {MAX_NAME_LENGTH} characters."
)


def _image(event, settings: config.Settings) -> ImageOut | None:
    """The earliest source's image, skipping sources whose images are switched off."""
    for source in event.sources:
        if image := _source_image(source, settings):
            return image
    return None


def _source_image(source, settings: config.Settings) -> ImageOut | None:
    """One source's own feed image, unless images are off for it or it is an attacker claim."""
    if not settings.publisher_images or not source.image_url:
        return None
    if source.source_id in settings.publisher_images_off_for or _is_claim(source):
        return None
    try:
        if not by_id(source.source_id).publisher_images:
            return None
    except KeyError:
        pass  # a source no longer in the registry keeps its stored image
    return ImageOut(url=source.image_url, publisher=source.publisher)


def _is_claim(source) -> bool:
    try:
        return by_id(source.source_id).tier == Tier.ATTACKER_CLAIM
    except KeyError:
        return False


def _investigating(event) -> bool:
    if event.status == "disputed":
        return False
    return any(
        not _is_claim(s) and verifier.under_investigation(f"{s.headline}\n{s.excerpt}")
        for s in event.sources
    )


def create_app(
    database_url: str | None = None,
    clock: Callable[[], datetime] | None = None,
    *,
    budgets: Budgets | None = None,
    monotonic: Callable[[], float] = system_monotonic,
) -> FastAPI:
    """The API. ``clock`` gives the current time (tests fix it); it ranks Trending and ends the
    widgets' windows. ``budgets`` overrides the configured rate limits and ``monotonic`` is the
    rate limiter's clock (tests drive both)."""
    settings = config.load()
    budgets = budgets or Budgets(
        per_minute=settings.rate_limit_per_minute,
        lookup_per_minute=settings.rate_limit_lookup_per_minute,
        web_per_minute=settings.rate_limit_web_per_minute,
        sign_in_per_hour=settings.rate_limit_sign_in_per_hour,
        engagement_per_minute=settings.rate_limit_engagement_per_minute,
    )
    # The browser suite's seeded events are from November 2026; it fixes the API's clock with
    # TEST_NOW so the lookup's window, Trending, the widgets and source health never depend on
    # the day it runs. Honoured only in the test environment.
    fixed = os.environ.get("TEST_NOW") if settings.environment == "test" else None
    if clock is None and fixed:
        fixed_at = datetime.fromisoformat(fixed)
        clock = lambda: fixed_at
    now = clock or (lambda: datetime.now(UTC))
    url = database_url or settings.database_url

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        with ConnectionPool(url, min_size=1, max_size=5, open=True) as pool:
            app.state.pool = pool
            yield

    production = settings.environment == "production"
    if production and not settings.web_server_token:
        raise SystemExit(
            "WEB_SERVER_TOKEN must be set in production (the web app's server sends it; see the"
            " README), or every page render would share one client's rate limit"
        )
    # The interactive documentation is for development; production serves the JSON API only.
    docs = {"docs_url": None, "redoc_url": None, "openapi_url": None} if production else {}
    app = FastAPI(title="Compromised API", version="1", lifespan=lifespan, **docs)
    app.add_middleware(
        CORSMiddleware, allow_origins=list(settings.web_origins), allow_methods=["GET"]
    )
    app.add_middleware(HttpGuards)
    # Added last, so it runs first: a refused request never reaches a route or the database.
    app.add_middleware(
        RateLimit,
        budgets=budgets,
        monotonic=monotonic,
        proxy_header=settings.trusted_proxy_header,
        web_token=settings.web_server_token,
    )
    # Outermost: every request is logged once, refused ones included.
    app.add_middleware(AccessLog, routes=app.router.routes)

    @app.get("/v1/events", response_model=EventPageOut)
    def list_events(
        request: Request,
        response: Response,
        limit: Annotated[int, Query(ge=1, le=storage.MAX_PAGE_SIZE)] = 20,
        cursor: str | None = None,
        tab: TabId = DEFAULT_TAB,
    ):
        if tab == "trending":
            return trending(request, response, limit=limit, cursor=cursor)
        with request.app.state.pool.connection() as conn:
            try:
                page = storage.list_events(conn, limit=limit, cursor=cursor, tab=tab.value)
            except storage.InvalidCursor:
                raise HTTPException(status_code=400, detail="Invalid cursor") from None
        response.headers["Cache-Control"] = "public, max-age=15"
        return _page_out(page, settings)

    @app.get("/v1/incidents", response_model=EventPageOut)
    def list_incidents(
        request: Request,
        response: Response,
        limit: Annotated[int, Query(ge=1, le=storage.MAX_PAGE_SIZE)] = 20,
        cursor: str | None = None,
    ):
        """Every stored incident, attacker claims included (each marked by its trust status and
        its sources' ``claim``), newest first, paged by ``next_cursor``. Commentary, research,
        announcements, legal news and placeholder claims are not incidents and are left out."""
        with request.app.state.pool.connection() as conn:
            try:
                page = storage.list_incidents(conn, limit=limit, cursor=cursor)
            except storage.InvalidCursor:
                raise HTTPException(status_code=400, detail="Invalid cursor") from None
        response.headers["Cache-Control"] = "public, max-age=15"
        return _page_out(page, settings)

    @app.get("/v1/search", response_model=EventPageOut)
    def search_events(
        request: Request,
        response: Response,
        q: Annotated[str, Query(max_length=search_storage.MAX_QUERY_LENGTH)] = "",
        tab: FilterTabId | None = None,
        category: Annotated[list[CategoryId], Query()] = [],  # noqa: B006 (FastAPI copies it)
        source: Annotated[list[SourceId], Query()] = [],  # noqa: B006
        status: Annotated[list[StatusId], Query()] = [],  # noqa: B006
        since: Annotated[date | None, Query(alias="from")] = None,
        until: Annotated[date | None, Query(alias="to")] = None,
        limit: Annotated[int, Query(ge=1, le=storage.MAX_PAGE_SIZE)] = 20,
        cursor: str | None = None,
    ):
        """Published events matching a query and filters, newest first. ``q`` matches an
        organization, product, vendor, threat actor, attack vector or any word of the sources;
        CVE identifiers in it match exactly. ``from`` and ``to`` are UTC dates, both inclusive."""
        filters = search_storage.Filters(
            query=q,
            tab=tab.value if tab else None,
            categories=tuple(c.value for c in category),
            sources=tuple(s.value for s in source),
            statuses=tuple(s.value for s in status),
            since=_utc_day(since),
            until=_utc_day(until + timedelta(days=1)) if until else None,
        )
        with request.app.state.pool.connection() as conn:
            try:
                page = search_storage.search(conn, filters, limit=limit, cursor=cursor)
            except storage.InvalidCursor:
                raise HTTPException(status_code=400, detail="Invalid cursor") from None
        response.headers["Cache-Control"] = "public, max-age=30"
        return _page_out(page, settings)

    @app.get("/v1/trending", response_model=EventPageOut)
    def trending(
        request: Request,
        response: Response,
        limit: Annotated[int, Query(ge=1, le=storage.MAX_PAGE_SIZE)] = 20,
        cursor: str | None = None,
    ):
        """Published events ranked by distinct source coverage with recency decay
        (storage.search.trending). The Trending tab of /v1/events lists the same."""
        with request.app.state.pool.connection() as conn:
            try:
                page = search_storage.trending(conn, now=now(), limit=limit, cursor=cursor)
            except storage.InvalidCursor:
                raise HTTPException(status_code=400, detail="Invalid cursor") from None
        response.headers["Cache-Control"] = "public, max-age=30"
        return _page_out(page, settings)

    @app.get("/v1/filters", response_model=FiltersOut)
    def filters(response: Response):
        response.headers["Cache-Control"] = "public, max-age=300"
        return FiltersOut(
            tabs=[FilterOptionOut(id=t, label=TABS[t]) for t in FilterTabId],
            categories=[FilterOptionOut(id=c, label=label) for c, label in CATEGORIES.items()],
            sources=[FilterOptionOut(id=s.id, label=s.name) for s in REGISTRY],
            statuses=[
                FilterOptionOut(id=s, label=label) for s, label in verifier.STATUS_NAMES.items()
            ],
        )

    @app.get(
        "/v1/events/{event_id}",
        response_model=EventDetailOut,
        responses={404: {"description": "No such event"}, 308: {"description": "Regrouped"}},
    )
    def get_event(request: Request, response: Response, event_id: int):
        """One event by its id. Ids are stable: an event keeps its id as sources join it. An
        event deleted by regrouping answers with a permanent redirect to the event its record
        joined, so a shared link keeps working.

        With a reader's session (from the web server, as for the account routes) the answer
        carries their reactions and ticked steps and is never cached; without one both are
        null."""
        with request.app.state.pool.connection() as conn:
            event = storage.get_event(conn, event_id)
            if event is None:
                target = storage.event_redirect(conn, event_id)
                if target is None:
                    raise HTTPException(status_code=404, detail="Event not found")
                return RedirectResponse(
                    f"/v1/events/{target}",
                    status_code=308,
                    headers={"Cache-Control": "public, max-age=300"},
                )
            account_id = None
            if request.headers.get(account_api.SESSION_HEADER):
                response.headers["Cache-Control"] = "no-store"
                session = account_api.reader_session(request, conn, settings, now())
                account_id = session.account_id if session else None
            else:
                response.headers["Cache-Control"] = "public, max-age=60"
            extra = substance.detail(
                conn,
                event,
                serve_unreviewed=settings.serve_unreviewed_guidance,
                account_id=account_id,
            )
        return EventDetailOut.model_validate({**_event_fields(event, settings), **extra})

    @app.get("/v1/reactions")
    def reaction_kinds(response: Response):
        """The reactions a signed-in reader can give, in display order (compromised.reactions)."""
        response.headers["Cache-Control"] = "public, max-age=3600"
        return {
            "reactions": [
                {"kind": kind, "emoji": emoji, "label": label}
                for kind, (emoji, label) in reactions.REACTIONS.items()
            ]
        }

    @app.get("/v1/shares/{token}", responses={404: {"description": "Unknown or expired"}})
    def open_share(request: Request, response: Response, token: str):
        """A share link (docs/api-incident-substance.md, section 11): the incident's summary,
        verdict, steps and sources, and the sharer's display name unless they shared
        anonymously. Nothing else about the sharer."""
        found = None
        if shares.well_formed(token):
            with request.app.state.pool.connection() as conn:
                found = shares.open_share(
                    conn, token, now(), serve_unreviewed=settings.serve_unreviewed_guidance
                )
        if found is None:
            raise HTTPException(status_code=404, detail="This link has expired or never existed.")
        response.headers["Cache-Control"] = "public, max-age=60"
        return found

    view_counter = engagement.ViewCounter(monotonic)

    @app.post(
        "/v1/events/{event_id}/view",
        status_code=202,
        responses={
            404: {"description": "No such event"},
            403: {"description": "Not the web server"},
        },
    )
    async def count_view(request: Request, response: Response, event_id: int):
        """Count a page view (compromised.engagement). Only the web app's server may call it,
        naming the reader in X-Compromised-Client and their User-Agent in the body. Nothing
        about the reader is stored or logged."""
        response.headers["Cache-Control"] = "no-store"
        account_api.require_web_server(request, settings)
        try:
            raw = await request.body()
            body = ViewIn.model_validate(json.loads(raw) if raw else {})
        except (ValueError, ValidationError):
            raise HTTPException(
                status_code=422, detail='Send at most {"agent": <text>}.', headers=NO_STORE
            ) from None
        client = request.headers.get(account_api.CLIENT_HEADER)

        def count():
            with request.app.state.pool.connection() as conn:
                live = storage.live_event_id(conn, event_id)
                if live is None:
                    return None
                if view_counter.should_count(client=client, agent=body.agent, event_id=live):
                    return True, storage.add_view(conn, live)
                return False, storage.view_count(conn, live)

        result = await run_in_threadpool(count)
        if result is None:
            raise HTTPException(status_code=404, detail="Event not found", headers=NO_STORE)
        counted, views = result
        return {"counted": counted, "views": views}

    @app.post("/v1/lookup", response_model=LookupOut)
    async def lookup(request: Request, response: Response):
        """Each name's incidents from the last 90 days (#12). Names come in the body, never the
        URL, so they reach no access log; nothing about them is stored or logged, and the
        answer may not be kept by any cache. A refusal does not repeat what was sent."""
        response.headers["Cache-Control"] = "no-store"
        try:
            body = LookupIn.model_validate(json.loads(await request.body()))
        except (ValueError, ValidationError):
            raise HTTPException(
                status_code=422, detail=LOOKUP_REFUSED, headers={"Cache-Control": "no-store"}
            ) from None
        names: list[str] = []
        for raw in body.names:
            name = search_storage.clean_query(raw)
            if not name:
                raise HTTPException(
                    status_code=422, detail=LOOKUP_REFUSED, headers={"Cache-Control": "no-store"}
                )
            if name.casefold() not in {n.casefold() for n in names}:
                names.append(name)
        since = now() - timedelta(days=lookup_storage.LOOKUP_DAYS)
        known = catalog.load()
        results = []
        with request.app.state.pool.connection() as conn:
            for name in names:
                org = known.resolve(name)
                if org is not None:
                    match = MatchOut(key=org.key, name=org.name, logo_key=org.logo)
                    interest = matching.interest_in(key=org.key)
                else:
                    stored = lookup_storage.stored_organization(conn, name)
                    match = MatchOut(key=None, name=stored, logo_key=None) if stored else None
                    interest = matching.interest_in(name=stored)
                events = lookup_storage.events_about(conn, interest, since=since) if match else []
                results.append(
                    LookupResultOut(
                        name=name,
                        match=match,
                        events=[
                            EventOut.model_validate(_event_fields(e, settings)) for e in events
                        ],
                    )
                )
        return LookupOut(window_days=lookup_storage.LOOKUP_DAYS, results=results)

    @app.post("/v1/feed/for-services", response_model=CuratedPageOut)
    async def feed_for_services(request: Request, response: Response):
        """The "for you" feed for a reader who is not signed in: incidents involving the
        services in the body, each saying why (``because``). Services come in the body, never
        the URL, and nothing about them is stored, logged or cached; a refusal does not repeat
        what was sent. Same rule and shape as the signed-in curated feed."""
        response.headers["Cache-Control"] = "no-store"
        try:
            body = ForServicesIn.model_validate(json.loads(await request.body()))
            wanted = []
            for s in body.services:
                if (s.key is None) == (s.name is None):
                    raise ValueError("one of key or name")
                key, name = accounts.resolve_service(key=s.key, name=s.name)
                if (key, name) not in wanted:
                    wanted.append((key, name))
        except (ValueError, KeyError, ValidationError):
            raise HTTPException(
                status_code=422, detail=FOR_SERVICES_REFUSED, headers=NO_STORE
            ) from None
        services = [GivenService(key=key, name=name) for key, name in wanted]
        with request.app.state.pool.connection() as conn:
            try:
                page = accounts.feed_for(conn, services, limit=body.limit, cursor=body.cursor)
            except storage.InvalidCursor:
                raise HTTPException(
                    status_code=400, detail="Invalid cursor", headers=NO_STORE
                ) from None
        return _curated_out(page, services, settings)

    @app.post("/v1/reports", status_code=201)
    async def report(request: Request, response: Response):
        """A reader's report of a problem with an incident (#23), stored for the team to review.
        Nothing about the reader is kept; the answer may not be cached."""
        response.headers["Cache-Control"] = "no-store"
        try:
            body = ReportIn.model_validate(json.loads(await request.body()))
        except (ValueError, ValidationError):
            raise HTTPException(
                status_code=422,
                detail="Send an event id, one of the listed reasons and at most 500 characters of note.",
                headers={"Cache-Control": "no-store"},
            ) from None
        note = (body.note or "").strip() or None
        with request.app.state.pool.connection() as conn:
            stored = storage.add_report(conn, body.event_id, body.reason, note)
        if not stored:
            raise HTTPException(
                status_code=404, detail="No such event.", headers={"Cache-Control": "no-store"}
            )
        return {"stored": True}

    @app.get("/v1/lookup/names", response_model=CatalogNamesOut)
    def lookup_names(request: Request, response: Response):
        """Every organization and product the catalog knows, people use first, then every
        organisation with an evidenced incident the catalog does not know, for suggestions the
        browser filters itself: what a reader types is never sent to find them."""
        response.headers["Cache-Control"] = "public, max-age=300"
        known = catalog.load()
        # The curated first screen, other everyday brands, makers' products, then the rest.
        listed = known.picker_order()
        with request.app.state.pool.connection() as conn:
            hit = storage.hit_organisations(conn)
        extra = [n for n in hit if known.resolve(n) is None]
        return CatalogNamesOut(
            names=[
                CatalogNameOut(
                    key=o.key,
                    name=o.name,
                    aliases=[a for a in o.aliases if a != o.name],
                    logo_key=o.logo,
                    domain=o.domain or None,
                    people_use=o.people_use and o.everyday,
                    from_incidents=False,
                )
                for o in listed
            ]
            + [
                CatalogNameOut(
                    key="log:" + re.sub(r"[^a-z0-9]+", "-", n.casefold()).strip("-"),
                    name=n,
                    aliases=[],
                    logo_key=None,
                    domain=known.domain_by_name(n),
                    people_use=False,
                    from_incidents=True,
                )
                for n in extra
            ]
        )

    @app.get("/v1/scoring", response_model=ScoringOut)
    def scoring(response: Response):
        response.headers["Cache-Control"] = "public, max-age=300"
        return ScoringOut(
            claim_only=TIER_WEIGHT[Tier.ATTACKER_CLAIM],
            one_outlet=TIER_WEIGHT[Tier.PRESS],
            per_extra_outlet=verifier.PER_EXTRA_OUTLET,
            press_cap=verifier.PRESS_CAP,
            official=TIER_WEIGHT[Tier.OFFICIAL],
            official_and_press=verifier.OFFICIAL_AND_PRESS,
            disputed=verifier.DISPUTED,
            sources=[
                ScoredSourceOut(name=s.name, tier=str(s.tier), weight=s.weight) for s in REGISTRY
            ],
            trending=TrendingRuleOut(
                window_hours=int(search_storage.TRENDING_WINDOW.total_seconds() // 3600),
                half_life_hours=search_storage.TRENDING_HALF_LIFE_HOURS,
            ),
        )

    @app.get("/v1/tabs", response_model=list[TabOut])
    def list_tabs(response: Response):
        response.headers["Cache-Control"] = "public, max-age=300"
        return [TabOut(id=tab_id, label=label) for tab_id, label in TABS.items()]

    @app.get("/v1/status", response_model=StatusOut)
    def status(request: Request, response: Response):
        """Overall ingestion status and each source's health. Error details stay server-side."""
        with request.app.state.pool.connection() as conn:
            current = health.ingestion_status(conn, REGISTRY, now=now())
        response.headers["Cache-Control"] = "public, max-age=15"
        return StatusOut(
            status=current.status,
            last_success_at=current.last_success_at,
            sources=[
                SourceHealthOut(
                    id=h.source_id,
                    name=h.name,
                    tier=str(h.tier),
                    interval_seconds=h.interval_seconds,
                    state=h.state,
                    last_attempt_at=h.last_attempt_at,
                    last_success_at=h.last_success_at,
                    consecutive_failures=h.consecutive_failures,
                )
                for h in current.sources
            ],
        )

    # Widget figures (#15). The KEV catalog is fetched hourly, so its figures keep 5 minutes.

    @app.get("/v1/widgets/exploited-by-month", response_model=ExploitedByMonthOut)
    def exploited_by_month(
        request: Request,
        response: Response,
        months: Annotated[int, Query(ge=1, le=60)] = 12,
    ):
        with request.app.state.pool.connection() as conn:
            history = widgets.exploitation_history(conn, now=now(), months=months)
        response.headers["Cache-Control"] = "public, max-age=300"
        return ExploitedByMonthOut(
            months=[MonthOut.model_validate(asdict(m)) for m in history.months],
            spike_rule=widgets.SPIKE_RULE,
            date_basis=widgets.DATE_BASIS,
            date_basis_label=widgets.DATE_BASIS_LABEL,
            catalog=KevCatalogOut.model_validate(asdict(history.catalog))
            if history.catalog
            else None,
        )

    @app.get("/v1/widgets/recently-exploited", response_model=RecentlyExploitedOut)
    def recently_exploited(request: Request, response: Response):
        with request.app.state.pool.connection() as conn:
            flaws = widgets.recently_exploited(conn)
        response.headers["Cache-Control"] = "public, max-age=300"
        return RecentlyExploitedOut(
            items=[ExploitedFlawOut.model_validate(asdict(f)) for f in flaws]
        )

    @app.get("/v1/widgets/most-reported", response_model=MostReportedOut)
    def most_reported(
        request: Request,
        response: Response,
        # The incident log's periods (#18): its sidebar switches between them like the globe.
        days: int = widgets.MOST_REPORTED_DAYS,
    ):
        at = now()
        if days not in MOST_REPORTED_PERIODS:
            raise HTTPException(status_code=422, detail="days must be 7, 30 or 90")
        with request.app.state.pool.connection() as conn:
            top = widgets.most_reported(conn, now=at, days=days)
        response.headers["Cache-Control"] = "public, max-age=60"
        since, until = widgets.period(at, days)
        return MostReportedOut(
            window_days=days,
            since=since,
            until=until,
            items=[
                OrganisationOut.model_validate(
                    {**asdict(o), "domain": catalog.load().domain_for(o.key)}
                )
                for o in top
            ],
            rule=scope.HIT_RULE,
        )

    # The incident log's globe and calendar (#18).

    @app.get("/v1/places", response_model=PlacesOut)
    def places(
        request: Request,
        response: Response,
        days: Annotated[int, Query(ge=1, le=90)] = 30,
    ):
        with request.app.state.pool.connection() as conn:
            found = incident_log.places(conn, now=now(), days=days)
        response.headers["Cache-Control"] = "public, max-age=60"
        return PlacesOut(
            days=found.days,
            since=found.since,
            until=found.until,
            total=found.total,
            places=[PlaceOut.model_validate(asdict(p)) for p in found.places],
            unplaced=len(found.unplaced),
            unplaced_incidents=[IncidentRefOut.model_validate(asdict(i)) for i in found.unplaced],
            rule=scope.HIT_RULE,
        )

    @app.get("/v1/days", response_model=DaysOut)
    def days_(
        request: Request,
        response: Response,
        days: Annotated[int, Query(ge=7, le=366)] = 91,
    ):
        with request.app.state.pool.connection() as conn:
            found = incident_log.per_day(conn, now=now(), days=days)
        response.headers["Cache-Control"] = "public, max-age=60"
        return DaysOut(
            first_tracked_day=found.first_tracked_day,
            days=[DayOut.model_validate(asdict(d)) for d in found.days],
            rule=scope.HIT_RULE,
        )

    @app.get("/v1/widgets/hit-counts", response_model=HitCountsOut)
    def hit_counts(
        request: Request,
        response: Response,
        days: Annotated[int, Query(ge=1, le=366)] = widgets.MOST_REPORTED_DAYS,
    ):
        with request.app.state.pool.connection() as conn:
            found = widgets.hit_counts(conn, now=now(), days=days)
        response.headers["Cache-Control"] = "public, max-age=60"
        return HitCountsOut(
            days_requested=days,
            since=found.since,
            until=found.until,
            total=found.total,
            days=[HitDayOut.model_validate(asdict(d)) for d in found.days],
            rule=scope.HIT_RULE,
        )

    @app.get("/healthz")
    def healthz():
        return {"ok": True}

    # Accounts, My services and the curated feed (#24).
    account_api.register(app, settings, now)
    team_api.register(app, settings, now)

    return app


def _utc_day(day: date | None) -> datetime | None:
    return datetime.combine(day, time(), tzinfo=UTC) if day else None


def _page_out(page, settings: config.Settings) -> EventPageOut:
    return EventPageOut(
        events=[EventOut.model_validate(_event_fields(e, settings)) for e in page.events],
        next_cursor=page.next_cursor,
    )


class BecauseOut(BaseModel):
    service_id: str | None  # the reader's saved service; None in the signed-out feed
    name: str
    key: str | None
    role: Literal["victim", "product", "vendor", "organisation"]


class CuratedEventOut(EventOut):
    because: list[BecauseOut]


class CuratedPageOut(BaseModel):
    events: list[CuratedEventOut]
    next_cursor: str | None


def _curated_out(page, services, settings: config.Settings) -> CuratedPageOut:
    return CuratedPageOut(
        events=[
            CuratedEventOut.model_validate(
                {
                    **_event_fields(e, settings),
                    "because": [
                        {**b, "service_id": str(b["service_id"]) if b["service_id"] else None}
                        for b in matching.reasons(e, services)
                    ],
                }
            )
            for e in page.events
        ],
        next_cursor=page.next_cursor,
    )


def _event_fields(event, settings: config.Settings) -> dict:
    publishers = {s.record_id: s.publisher for s in event.sources}
    return {
        **asdict(event),
        "headline": event.title,
        "event_type_label": EVENT_TYPES[event.event_type],
        "roles": {
            group: [
                {
                    "name": r.name,
                    "key": r.key,
                    "record_id": r.record_id,
                    "publisher": publishers.get(r.record_id),
                    "evidence": r.evidence,
                    "field": r.field,
                }
                for r in getattr(event.roles, group)
            ]
            for group in ("victims", "products", "vendors", "reporters")
        },
        "category_label": CATEGORIES[event.category],
        "source_count": len(event.sources),
        "trust": _trust(event),
        "image": _image(event, settings),
        "investigating": _investigating(event),
        "sources": [
            {
                **asdict(s),
                # Shown as a summary: ends at a whole sentence, no call to action (api_text).
                "excerpt": tidy_excerpt(s.excerpt),
                "image": _source_image(s, settings),
                "claim": _is_claim(s),
            }
            for s in event.sources
        ],
        "organization_vendor": _vendor(event.organization_key),
        "organization_domain": catalog.load().domain_for(event.organization_key),
        "reactions": reactions.counts(event.reactions),
        "verdict": substance.verdict_out(event.verdict, publishers),
        "first_step": substance.first_step(
            event, serve_unreviewed=settings.serve_unreviewed_guidance
        ),
        "date_kind": (
            "listed" if event.sources and event.sources[0].source_id == "cisa-kev" else "reported"
        ),
        "release": (
            {"kind": event.release_kind, "summary": event.release_summary}
            if event.release_kind
            else None
        ),
    }


def _vendor(organization_key: str | None) -> str | None:
    if not organization_key:
        return None
    known = catalog.load()
    product = known.by_key(organization_key)
    vendor = known.by_key(product.vendor) if product and product.vendor else None
    return vendor.name if vendor and vendor.key != organization_key else None


def _trust(event) -> dict | None:
    if event.status is None:
        return None
    return {
        "status": event.status,
        "label": event.status_label,
        "score": event.score,
        "sources": list(event.score_sources),
    }
