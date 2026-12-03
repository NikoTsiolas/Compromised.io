"""Deduplicator: assigns each new source record to an event.

Order of evidence (spec #1, "Deduplicator"), first hit wins:
1. An identical canonical URL: another source already gave a record for the same article.
2. A shared CVE identifier: the record names a CVE that a record of the event names, published
   within ``Grouping.cve_window_days`` of it.
3. The same patch release or exploited-flaw batch (#21, pipeline.batches): a structured
   source's flaw joins the event holding its vendor product's other flaws of that day.
4. Same organization and similar headline: the record names the organization an event is
   about, and its headline's trigram similarity to one of that event's headlines reaches
   ``Grouping.headline_similarity``, published within ``organization_window_hours`` by another
   source (one feed's own items about one organization are separate stories). Records
   that name CVEs never join an event whose records name only other CVEs: those are different
   flaws in one product, and their headlines are often near-identical templates.
5. Shared distinctive terms (#22, pipeline.shared_terms): a publisher's report joins an event
   another publisher reported within the window when they share terms no other event in the
   window uses, at least one of them a count, a product or package name, a CVE or a named
   actor ("13 ... packages", "NuGet", "job", "assessments"). This catches one campaign that two
   outlets described with different organisation readings and different wording.
6. An attacker claim (Ransomware.live) joins the earliest event holding the same group's claim
   about the same victim within two weeks, named the same or one name the start of the other
   ("Thomas More University" and "... of Applied Sciences"; pipeline.claims). Claims never join
   by the rules above.
Otherwise the record starts an event of its own. An event's title is always its earliest
record's original headline. The same organization alone never merges.
"""

import re
from dataclasses import dataclass
from datetime import timedelta

import psycopg

from compromised import config, storage
from compromised.pipeline import batches, claims, classifier, scope, shared_terms
from compromised.pipeline.extractor import extract
from compromised.records import SourceRecord
from compromised.sources import REGISTRY


@dataclass(frozen=True)
class Assignment:
    event_id: int
    created: bool  # True when the record started a new event


def assign(
    conn: psycopg.Connection, record: SourceRecord, rules: config.Grouping | None = None
) -> Assignment | None:
    """Store the record under an event. Returns None if the record is already stored."""
    rules = rules or config.Grouping.from_env()
    if storage.record_exists(conn, record):
        return None
    event_id = _matching_event(conn, record, rules)
    created = event_id is None
    if created:
        event_id = storage.create_event(conn, record, batch_key=batches.key_for(record))
    storage.insert_record(conn, record, event_id)
    storage.refresh_event_header(conn, event_id)
    return Assignment(event_id=event_id, created=created)


def _matching_event(conn, record: SourceRecord, rules: config.Grouping) -> int | None:
    by_url = storage.event_with_canonical_url(conn, record.canonical_url)
    if by_url is not None:
        return by_url
    by_cve = storage.event_sharing_a_cve(
        conn,
        cves=record.cves,
        published_at=record.published_at,
        window=timedelta(days=rules.cve_window_days),
    )
    if by_cve is not None:
        return by_cve
    named = _by_named_product(conn, record)
    if named is not None:
        return named
    key = batches.key_for(record)
    if key is not None:
        # A batched flaw joins its batch or starts it; it never joins a news story by headline.
        return storage.event_with_batch_key(conn, key)
    if classifier.source_prior(record.source_id) == "claim":
        return _by_claimed_victim(conn, record)
    return _by_organisation(conn, record, rules) or _by_shared_terms(conn, record)


def _by_claimed_victim(conn, record: SourceRecord, *, exclude: int | None = None) -> int | None:
    """The earliest event holding a claim by the same group about the same victim
    (pipeline.claims.same_victim) within ``claims.WINDOW``: a group often relists one victim
    under a longer or shorter name. ``exclude`` is the record's own event when regrouping."""
    metadata = record.metadata or {}
    group, victim = metadata.get("group_key"), metadata.get("victim")
    if not (isinstance(group, str) and isinstance(victim, str)) or claims.is_placeholder(victim):
        return None
    for event_id, other in storage.records_near(
        conn, published_at=record.published_at, window=claims.WINDOW, source_ids=[record.source_id]
    ):
        theirs = other.metadata or {}
        if (
            event_id != exclude
            and other.canonical_url != record.canonical_url
            and theirs.get("group_key") == group
            and claims.same_victim(victim, str(theirs.get("victim") or ""))
        ):
            return event_id
    return None


def regroup_claim(conn: psycopg.Connection, record_id: int) -> int:
    """Move a stored attacker claim into an earlier event holding the same group's claim about
    the same victim (``_by_claimed_victim``); used by compromised.regroup. Returns the record's
    event id."""
    record = storage.record_by_id(conn, record_id)
    current = storage.record_event(conn, record_id)
    target = _by_claimed_victim(conn, record, exclude=current)
    if target is None or not storage.event_is_earlier(conn, target, current):
        return current
    return move_record(conn, record_id, target)


NAMED_PRODUCT_WINDOW = timedelta(days=7)


def _structured_product(record: SourceRecord) -> str | None:
    """A catalog entry's product name distinctive enough to find in a news story: two words or
    more ("MONAI Label"), never "Multiple Products"."""
    product = (record.metadata or {}).get("product")
    if not isinstance(product, str) or product.casefold() == "multiple products":
        return None
    return product if len(product.split()) >= 2 else None


def _by_named_product(conn, record: SourceRecord) -> int | None:
    """A catalog entry of an exploited flaw joins the news story, within a week, whose words
    name its product ("a previously unknown flaw in MONAI Label", #69 and #397); a news story
    joins the catalog entry naming the product its words name. Lists never join this way."""
    structured = classifier.source_prior(record.source_id) == "exploited"
    if not structured and (not shared_terms.comparable(record) or shared_terms.is_list(record)):
        return None
    product = _structured_product(record) if structured else None
    sources = (
        _comparable_sources()
        if structured
        else [s.id for s in REGISTRY if classifier.source_prior(s.id) == "exploited"]
    )
    for event_id, other in storage.records_near(
        conn, published_at=record.published_at, window=NAMED_PRODUCT_WINDOW, source_ids=sources
    ):
        if structured:
            if not product or shared_terms.is_list(other):
                continue
            text = f"{other.headline} {other.excerpt}"
            name = product
        else:
            name = _structured_product(other)
            if not name:
                continue
            text = f"{record.headline} {record.excerpt}"
        if record.cves and other.cves and not set(record.cves) & set(other.cves):
            continue  # another flaw in the same product ("Another Critical ... Flaw", #49)
        if re.search(rf"(?i)(?<!\w){re.escape(name)}(?!\w)", text):
            return event_id
    return None


def _by_organisation(conn, record: SourceRecord, rules: config.Grouping) -> int | None:
    affected = extract(record)
    if affected is not None:
        window = timedelta(hours=rules.organization_window_hours)
        return storage.event_with_similar_headline(
            conn,
            organization=affected.key or affected.name,
            source_id=record.source_id,
            headline=record.headline,
            published_at=record.published_at,
            cves=record.cves,
            window=window,
            threshold=rules.headline_similarity,
        )
    return None


def _comparable_sources() -> list[str]:
    return [s.id for s in REGISTRY if shared_terms.comparable_source(s.id)]


def _by_shared_terms(
    conn, record: SourceRecord, rule: shared_terms.Rule | None = None, *, exclude: int | None = None
) -> int | None:
    """The event that shares distinctive terms with ``record`` (pipeline.shared_terms), the one
    sharing the most if several; ``exclude`` is the record's own event when regrouping."""
    rule = rule or shared_terms.Rule()
    if not shared_terms.comparable(record):
        return None
    near = [
        (event_id, other)
        for event_id, other in storage.records_near(
            conn,
            published_at=record.published_at,
            window=rule.window,
            source_ids=_comparable_sources(),
        )
        if event_id != exclude and other.canonical_url != record.canonical_url
    ]
    found = shared_terms.best_match(record, near, rule)
    return found[0] if found else None


def regroup_by_evidence(conn: psycopg.Connection, record_id: int) -> int:
    """Move a stored publisher's report into an earlier event that the organisation-and-headline
    rule or shared distinctive terms (#22) now tie it to; used by compromised.regroup to
    re-derive events stored before these rules. Returns the record's event id."""
    record = storage.record_by_id(conn, record_id)
    current = storage.record_event(conn, record_id)
    if batches.key_for(record) is not None or not shared_terms.comparable(record):
        return current
    rules = config.Grouping.from_env()
    organisation = storage.event_organisation(conn, current)
    target = None
    if organisation:
        target = storage.event_with_similar_headline(
            conn,
            organization=organisation,
            source_id=record.source_id,
            headline=record.headline,
            published_at=record.published_at,
            cves=record.cves,
            window=timedelta(hours=rules.organization_window_hours),
            threshold=rules.headline_similarity,
            exclude_event=current,
        )
    target = target or _by_shared_terms(conn, record, exclude=current)
    if target is None or not storage.event_is_earlier(conn, target, current):
        return current
    return move_record(conn, record_id, target)


def move_record(conn: psycopg.Connection, record_id: int, to_event_id: int | None = None) -> int:
    """Move a stored record to another event, or to a new event of its own when
    ``to_event_id`` is None, to correct a grouping mistake. Returns the record's event id.

    The record's content is never changed. Both events' titles, times, facts and tabs are
    recomputed; an event left without records is removed, and its address redirects to
    the record's new event.
    """
    with conn.transaction():
        from_event_id = storage.record_event(conn, record_id)
        if to_event_id is None:
            to_event_id = storage.create_event(conn, storage.record_by_id(conn, record_id))
        if to_event_id == from_event_id:
            return to_event_id
        storage.set_record_event(conn, record_id, to_event_id)
        for event_id in (from_event_id, to_event_id):
            if storage.delete_event_if_empty(conn, event_id, into=to_event_id):
                # The emptied event's page address now leads to where its record went (#11).
                storage.redirect_event(conn, event_id, to_event_id)
            else:
                storage.refresh_event_header(conn, event_id)
                scope.refresh_event(conn, event_id)
    return to_event_id


def rehome(conn: psycopg.Connection, record_id: int) -> int:
    """Put a structured source's flaw in the batch its effective metadata now calls for (#21):
    after a re-rating (a flaw now reported exploited leaves its release for an incident of its
    own), or when regrouping events stored before batches existed (compromised.regroup).

    A record whose event holds records of other sources (a news story joined it by CVE) stays
    where it is. Returns the record's event id."""
    with conn.transaction():
        record = storage.record_by_id(conn, record_id)
        event_id = storage.record_event(conn, record_id)
        key = batches.key_for(record)
        current = storage.event_batch_key(conn, event_id)
        if key is None or key == current:
            return event_id
        if storage.event_source_ids(conn, event_id) != {record.source_id}:
            return event_id
        if record.cves and any(
            set(other.cves) & set(record.cves)
            for other in storage.event_records(conn, event_id)
            if other.record_id != record_id
        ):
            # Two catalog entries naming the same flaws (#408/#478) stay one incident.
            return event_id
        target = storage.event_with_batch_key(conn, key)
        if target is None:
            if storage.event_record_count(conn, event_id) == 1:
                # Alone in its event: the event itself becomes the batch.
                storage.set_event_batch_key(conn, event_id, key)
                scope.refresh_event(conn, event_id)
                return event_id
            target = storage.create_event(conn, record, batch_key=key)
        return move_record(conn, record_id, target)
