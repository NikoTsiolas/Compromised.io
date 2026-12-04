"""Rebuild every incident's grouping from its stored source records under the current rules,
splitting as well as joining (the regroup only ever joins).

    uv run python -m compromised.rebuild            (pnpm db:rebuild-groups)   dry run: prints
    uv run python -m compromised.rebuild --apply    (pnpm db:rebuild-groups --apply)

How: the stored records, oldest first, are replayed through ingestion's own grouping
(deduplicator.assign, then compromised.regroup) into a scratch copy of the tables in a separate
schema, which is dropped afterwards. The stored records are never changed: they are only moved
between incidents, as the regroup moves them.

Each new group keeps the stored incident that already holds most of its records (the earliest on
a tie), so its address, views, reactions, ticked steps, share links, comments, alert and team-post history
and reports stay where readers left them. Records leaving it start or join the incident their new
group keeps. An incident left empty is deleted and redirects to where its records went, and what
readers attached to it moves there too (storage.delete_event_if_empty). What readers attached to
an incident that is split stays with the part that keeps its address; the output says so for
every split, so nothing moves silently.

The scratch replay reads no model output: groups are rebuilt by the rules alone.
"""

import argparse
import uuid
from collections import Counter
from dataclasses import dataclass, field

import psycopg

from compromised import config, regroup, sources, storage
from compromised.pipeline import deduplicator, scope


@dataclass(frozen=True)
class Group:
    records: tuple[int, ...]  # stored record ids, oldest first
    keeps: int | None  # the stored incident it keeps, or None for a new one
    from_events: tuple[int, ...]  # stored incidents its records come from


@dataclass
class Plan:
    groups: list[Group] = field(default_factory=list)

    def changed(self) -> list[Group]:
        return [g for g in self.groups if len(g.from_events) != 1 or g.keeps is None]

    def splits(self) -> dict[int, list[Group]]:
        """Stored incident -> the new groups its records go to, for incidents that split."""
        out: dict[int, list[Group]] = {}
        for g in self.groups:
            for e in g.from_events:
                out.setdefault(e, []).append(g)
        return {e: gs for e, gs in out.items() if len(gs) > 1}

    def joins(self) -> list[Group]:
        return [g for g in self.groups if len(g.from_events) > 1]


def plan(conn: psycopg.Connection, database_url: str) -> Plan:
    """What a rebuild would do, computed in a scratch schema; changes nothing."""
    stored = conn.execute(
        "select id, source_id, guid, canonical_url, event_id from source_records"
        " order by published_at, id"
    ).fetchall()
    schema = f"rebuild_{uuid.uuid4().hex[:12]}"
    conn.execute(f"create schema {schema}")
    try:
        storage.migrate(database_url, schema=schema)
        with psycopg.connect(
            database_url, autocommit=True, options=f"-c search_path={schema},public"
        ) as scratch:
            scratch.execute(
                f"insert into {schema}.sources select * from public.sources on conflict do nothing"
            )
            for source in sources.REGISTRY:
                storage.upsert_source(scratch, source)
            for record_id, *_ in stored:
                record = storage.record_by_id(conn, record_id)
                assigned = deduplicator.assign(scratch, record)
                if assigned is not None:
                    scope.refresh_event(scratch, assigned.event_id)
            regroup.regroup(scratch)
            new_event = {
                (s, g, u): e
                for s, g, u, e in scratch.execute(
                    "select source_id, guid, canonical_url, event_id from source_records"
                )
            }
    finally:
        conn.execute(f"drop schema {schema} cascade")

    members: dict[int, list[tuple[int, int]]] = {}
    for record_id, source_id, guid, url, old_event in stored:
        members.setdefault(new_event[(source_id, guid, url)], []).append((record_id, old_event))
    groups = sorted(members.values(), key=lambda m: m[0][0])
    # Each stored incident goes to the new group holding most of its records (the earliest on a
    # tie); a group keeps, of the incidents that go to it, the one it holds most records of.
    counts = [Counter(old for _, old in g) for g in groups]
    best_group: dict[int, int] = {}
    for old in {old for c in counts for old in c}:
        best_group[old] = max(range(len(groups)), key=lambda i: (counts[i][old], -i))
    out = Plan()
    for i, group in enumerate(groups):
        mine = [old for old, g in best_group.items() if g == i]
        order = {old: j for j, (_, old) in reversed(list(enumerate(group)))}
        keeps = min(mine, key=lambda e: (-counts[i][e], order[e])) if mine else None
        out.groups.append(
            Group(
                records=tuple(r for r, _ in group),
                keeps=keeps,
                from_events=tuple(sorted(counts[i], key=order.get)),
            )
        )
    return out


def apply(conn: psycopg.Connection, found: Plan) -> None:
    """Move records so the stored incidents match ``found``; incidents left empty are deleted
    and redirect (deduplicator.move_record)."""
    for group in found.changed():
        target = group.keeps
        for record_id in group.records:
            if storage.record_event(conn, record_id) != target:
                target = deduplicator.move_record(conn, record_id, target)


def describe(conn: psycopg.Connection, found: Plan) -> list[str]:
    def title(event_id):
        row = conn.execute("select title from events where id = %s", (event_id,)).fetchone()
        return row[0] if row else "?"

    lines = []
    for event_id, groups in sorted(found.splits().items()):
        lines.append(f"split event {event_id}: {title(event_id)}")
        for g in groups:
            where = (
                f"stays as event {event_id}"
                if g.keeps == event_id
                else (f"joins event {g.keeps}" if g.keeps else "becomes a new event")
            )
            lines.append(f"  {len(g.records)} record(s) {where}")
        lines.append(
            f"  what readers attached to event {event_id} (views, reactions, ticked steps,"
            " shares, comments, alerts, team posts, reports) stays with the part that keeps it"
        )
    for g in found.joins():
        others = [e for e in g.from_events if e != g.keeps]
        lines.append(
            f"join into event {g.keeps}: {title(g.keeps)} <- "
            + ", ".join(f"{e} ({title(e)})" for e in others)
        )
        lines.append(
            "  what readers attached to the joined events (comments included) moves into it (an alert or team post"
            " already made for it at the same level is kept instead of the joined one's)"
        )
    return lines


def main(argv=None) -> None:
    parser = argparse.ArgumentParser(prog="compromised.rebuild", description=__doc__.split("\n")[0])
    parser.add_argument("--apply", action="store_true", help="make the changes (default: dry run)")
    args = parser.parse_args(argv)
    url = config.load().database_url
    with psycopg.connect(url, autocommit=True) as conn:
        found = plan(conn, url)
        for line in describe(conn, found):
            print(line)
        changed = found.changed()
        print(
            f"{len(found.splits())} incident(s) would split, {len(found.joins())} group(s) would"
            f" join; {len(changed)} group(s) change in all"
        )
        if not args.apply:
            print("dry run: nothing changed (run with --apply to make these changes)")
            return
        with conn.transaction():
            apply(conn, found)
        print("applied")


if __name__ == "__main__":
    main()
