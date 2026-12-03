"""The shapes passed between pipeline stages and returned by storage."""

from dataclasses import dataclass, field
from datetime import datetime
from typing import Any


@dataclass(frozen=True)
class ParsedItem:
    """One feed item as the parser saw it. May still contain HTML; never stored."""

    guid: str | None
    link: str | None
    title: str
    summary_html: str
    published: datetime | None  # timezone-aware
    metadata: dict[str, Any] = field(default_factory=dict)
    # The image the publisher attached to the item in its own feed, unchecked.
    image_url: str | None = None


@dataclass(frozen=True)
class SourceRecord:
    """One normalized item from one source. Plain text only."""

    source_id: str
    guid: str | None
    canonical_url: str
    original_url: str
    headline: str
    excerpt: str
    published_at: datetime  # UTC
    fetched_at: datetime  # UTC
    metadata: dict[str, Any] = field(default_factory=dict)
    cves: tuple[str, ...] = ()  # CVE identifiers named in the headline or summary, upper case
    # The publisher's own feed image: https only, never downloaded, None when there is none.
    image_url: str | None = None
    # The stored record's id, when read back from storage (None before it is stored).
    record_id: int | None = None


@dataclass(frozen=True)
class Role:
    """One role in an incident (#22, pipeline.roles) and the evidence behind it."""

    role: str  # victim | product | vendor | reporter
    name: str
    key: str | None = None  # catalog key, when the name is in the catalog
    record_id: int | None = None  # the source record that supports it (None before storing)
    evidence: str = ""  # the record's own words, or the structured field's value
    field: str | None = None  # the structured field ("victim", "product", ...) or None


@dataclass(frozen=True)
class EventRoles:
    victims: tuple[Role, ...] = ()
    products: tuple[Role, ...] = ()
    vendors: tuple[Role, ...] = ()
    reporters: tuple[Role, ...] = ()


@dataclass(frozen=True)
class EventSource:
    record_id: int
    publisher: str
    url: str
    headline: str
    excerpt: str
    published_at: datetime
    image_url: str | None = None
    source_id: str = ""


@dataclass(frozen=True)
class Event:
    id: int
    title: str
    published_at: datetime
    first_seen_at: datetime
    sources: list[EventSource]
    category: str = "other"
    commentary: bool = False
    affected_organization: str = "unknown"  # "unknown" when no organization is known
    organization_key: str | None = None
    logo_key: str | None = None
    tabs: tuple[str, ...] = ()
    summary: str | None = None  # plain-language summary written by the model (#8)
    action_line: str | None = None  # only when a source states the action
    enrichment: str = "rules"  # "ai" once the model's reply was accepted, else "rules"
    # Trust (#7): set together or not at all; a score is never shown without its label and
    # sources. None until the event is assessed.
    status: str | None = None  # confirmed | reported | claimed | investigating | disputed
    status_label: str | None = None  # the reader-facing wording
    score: int | None = None  # 0-100 from the published formula
    score_sources: tuple[str, ...] = ()  # publishers the score counted
    # Search terms (#10, pipeline.search_terms), derived from the records' own words.
    cves: tuple[str, ...] = ()  # every CVE the records name, sorted
    threat_actors: tuple[str, ...] = ()
    attack_vector: str | None = None  # a label from search_terms.ATTACK_VECTORS
    # Incident quality (#21).
    organization_confidence: str | None = None  # "strong" | "weak"; None when unknown
    organization_hit: bool = False  # counted by the globe, companies and calendar (scope.HIT_RULE)
    release_kind: str | None = None  # "patch_release" | "exploited_list" (pipeline.batches)
    release_summary: str | None = None  # the release's summary line, from counts
    # Incident truth (#22, pipeline.roles).
    event_type: str = "other"
    is_incident: bool = True
    roles: EventRoles = field(default_factory=EventRoles)
    # What it involved and who it affects (pipeline.impact.Impact.to_json); None before the
    # first refresh after migration 017.
    impact: dict | None = None
    action_record_id: int | None = None  # the record the action line comes from
    views: int = 0
    reactions: dict = field(default_factory=dict)  # kind -> count (compromised.reactions)
    verdict: dict | None = None  # the stored row (pipeline.verdict); None for non-incidents
    guidance: dict | None = None  # the stored event_guidance row, for a card's first step
    # Plain words by fixed rules for a CISA catalog entry (pipeline.plain_words); else None.
    plain_summary: str | None = None
    action_plain: str | None = None


@dataclass(frozen=True)
class EventPage:
    events: list[Event]
    next_cursor: str | None
