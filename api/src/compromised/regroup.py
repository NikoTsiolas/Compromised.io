"""Re-derive every stored incident from its source records (#21, #22).

    uv run python -m compromised.regroup     (pnpm db:regroup)

Run it once after migrating to a new grouping or classification rule, and whenever the rules or
the catalog change. In order:
1. Flaws from structured sources go into their vendor's patch release or the day's exploited-flaw
   batch (#21, deduplicator.rehome).
2. Every event's facts are re-derived: event type, whether it is an incident, roles with their
   evidence, organisation, tabs, trust (#22, scope.refresh_all).
3. Each publisher's report, oldest first, joins an earlier event that the rules now tie it to:
   the same organisation with a similar headline, or shared distinctive terms (#22,
   deduplicator.regroup_by_evidence). This merges one campaign that two outlets reported under
   different organisation readings.
4. Each attacker claim, oldest first, joins an earlier event holding the same group's claim
   about the same victim (deduplicator.regroup_claim, pipeline.claims).
Repeatable: a second run moves nothing. Records are never changed, only moved between events;
an event left empty is deleted and its address redirects, in one hop, to the incident now
holding its records (event_redirects, #11). The merges are printed so they can be checked.
"""

from dataclasses import dataclass, field

import psycopg

from compromised import config, storage
from compromised.pipeline import batches, classifier, deduplicator, scope, shared_terms


@dataclass(frozen=True)
class Result:
    moved: int  # flaws that changed event (step 1)
    merged: list[tuple[int, int]] = field(default_factory=list)  # (from event, into event), step 3
    events: int = 0  # events after regrouping


def regroup(conn: psycopg.Connection) -> Result:
    moved = 0
    for record_id in storage.record_ids_of_sources(conn, batches.BATCHED_SOURCES):
        before = storage.record_event(conn, record_id)
        if deduplicator.rehome(conn, record_id) != before:
            moved += 1
    scope.refresh_all(conn)
    merged = []
    publishers = [s for s in storage.all_source_ids(conn) if shared_terms.comparable_source(s)]
    for record_id in storage.record_ids_of_sources(conn, publishers):
        before = storage.record_event(conn, record_id)
        after = deduplicator.regroup_by_evidence(conn, record_id)
        if after != before:
            merged.append((before, after))
    claimers = [s for s in storage.all_source_ids(conn) if classifier.source_prior(s) == "claim"]
    for record_id in storage.record_ids_of_sources(conn, claimers):
        before = storage.record_event(conn, record_id)
        after = deduplicator.regroup_claim(conn, record_id)
        if after != before:
            merged.append((before, after))
    return Result(moved=moved, merged=merged, events=len(storage.all_event_ids(conn)))


if __name__ == "__main__":
    with psycopg.connect(config.load().database_url, autocommit=True) as conn:
        result = regroup(conn)
        print(f"moved {result.moved} flaw record(s) into releases")
        for before, after in result.merged:
            print(f"merged a report of event {before} into event {after}")
        print(f"{len(result.merged)} report(s) merged; {result.events} event(s) re-derived")
