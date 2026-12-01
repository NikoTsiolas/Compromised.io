"""Regroup stored flaws into patch releases and exploited-flaw batches (#21), then re-derive every
event's facts (organisation confidence, whether an organisation was hit, tabs, trust).

    uv run python -m compromised.regroup     (pnpm db:regroup)

Run it once on a database filled before #21, where each Microsoft or CISA KEV flaw is an
incident of its own. Repeatable: a second run moves nothing. Records are never changed, only
moved between events (deduplicator.rehome); an event left empty is deleted and its address
redirects, in one hop, to the incident now holding its flaw (event_redirects, #11). A flaw whose
event also holds a news story that named its CVE stays with that story.
"""

from dataclasses import dataclass

import psycopg

from compromised import config, storage
from compromised.pipeline import batches, deduplicator, scope


@dataclass(frozen=True)
class Result:
    moved: int  # records that changed event
    events: int  # events after regrouping


def regroup(conn: psycopg.Connection) -> Result:
    moved = 0
    for record_id in storage.record_ids_of_sources(conn, batches.BATCHED_SOURCES):
        before = storage.record_event(conn, record_id)
        if deduplicator.rehome(conn, record_id) != before:
            moved += 1
    return Result(moved=moved, events=scope.refresh_all(conn))


if __name__ == "__main__":
    with psycopg.connect(config.load().database_url, autocommit=True) as conn:
        result = regroup(conn)
        print(f"moved {result.moved} record(s); re-derived {result.events} event(s)")
