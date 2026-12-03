"""Pipeline seam: rebuilding incidents from their stored records under the current rules
(compromised.rebuild), splitting as well as joining, dry run by default, keeping what readers
attached to an incident with the part that keeps its address.

The wrong merge is the real one the 2026-12-02 audit found (#134: a Google Chromium flaw stored
inside a Microsoft Outlook incident), replayed from tests/fixtures/real/audit-2026-12-02.json.
"""

from datetime import UTC, datetime

from compromised import rebuild, storage
from compromised.pipeline import deduplicator
from tests.pipeline.test_audit_substance import ingest, records
from tests.pipeline.test_incident_substance import record, store

AT = datetime(2026, 12, 2, 9, tzinfo=UTC)


def account(conn, email="reader@example.com") -> int:
    return conn.execute(
        "insert into accounts (email, created_at) values (%s, %s) returning id", (email, AT)
    ).fetchone()[0]


def record_ids(conn, event_id):
    return {r.record_id for r in storage.event_records(conn, event_id)}


def merged_wrongly(conn):
    """#134 as stored before the audit: the Chromium entry inside the Outlook incident."""
    ids = ingest(conn, 134)
    outlook = ids[[r.headline[:20] for r in records(134)].index("Microsoft Office Out")]
    chromium_record = next(
        rid
        for rid in sorted(record_ids(conn, ids[0]) | record_ids(conn, ids[1]))
        if storage.record_by_id(conn, rid).headline.startswith("Google Chromium")
    )
    deduplicator.move_record(conn, chromium_record, outlook)
    return outlook, chromium_record


def test_a_dry_run_prints_the_split_and_changes_nothing(conn, database_url):
    outlook, _ = merged_wrongly(conn)
    before = conn.execute("select id, event_id from source_records order by id").fetchall()

    found = rebuild.plan(conn, database_url)

    [split] = found.splits()
    assert split == outlook
    lines = rebuild.describe(conn, found)
    assert any(line.startswith(f"split event {outlook}") for line in lines)
    assert conn.execute("select id, event_id from source_records order by id").fetchall() == before
    # The scratch schema is gone.
    assert not conn.execute(
        "select 1 from information_schema.schemata where schema_name like 'rebuild_%'"
    ).fetchall()


def test_applying_splits_and_reader_data_stays_with_the_incident(conn, database_url):
    outlook, chromium = merged_wrongly(conn)
    reader = account(conn)
    storage.add_view(conn, outlook)
    storage.set_reaction(conn, reader, outlook, "useful", True, AT)
    storage.set_step(conn, reader, outlook, "update-now", True, AT)

    rebuild.apply(conn, rebuild.plan(conn, database_url))

    assert storage.record_event(conn, chromium) != outlook
    kept = storage.get_event(conn, outlook)
    assert kept is not None and kept.views == 1
    assert storage.my_reactions(conn, reader, outlook) == ["useful"]
    assert "Google" not in [v.name for v in kept.roles.vendors]
    # A second run finds nothing to change.
    assert rebuild.plan(conn, database_url).changed() == []


def test_applying_joins_and_carries_reader_data_into_the_kept_incident(conn, database_url):
    first = store(conn, record("bleepingcomputer", "Acme Bank confirms data breach", "x"))
    second_record = record(
        "securityweek", "Acme Bank confirms data breach affecting customers", "x", hours=1
    )
    second = storage.create_event(conn, second_record)  # stored apart, as before a rule
    storage.insert_record(conn, second_record, second)
    storage.refresh_event_header(conn, second)
    reader = account(conn)
    storage.add_view(conn, second)
    storage.set_reaction(conn, reader, second, "thanks", True, AT)
    conn.execute(
        "insert into account_alerts (account_id, event_id, level, queued_at)"
        " values (%s, %s, 'worth_checking', %s)",
        (reader, second, AT),
    )

    found = rebuild.plan(conn, database_url)
    [join] = found.joins()
    assert join.keeps == first
    rebuild.apply(conn, found)

    assert storage.get_event(conn, second) is None
    assert storage.get_event(conn, first).views == 1
    assert storage.my_reactions(conn, reader, first) == ["thanks"]
    assert (
        conn.execute(
            "select count(*) from account_alerts where event_id = %s", (first,)
        ).fetchone()[0]
        == 1
    )
    assert conn.execute(
        "select to_event_id from event_redirects where from_event_id = %s", (second,)
    ).fetchone() == (first,)


def test_a_split_incident_keeps_its_address_with_the_part_holding_most_of_its_records(
    conn, database_url
):
    outlook, chromium = merged_wrongly(conn)
    # Every other #134 record joins the Outlook incident first, as stored before the audit.
    for rid in [r for r in _all_record_ids(conn) if storage.record_event(conn, r) != outlook]:
        deduplicator.move_record(conn, rid, outlook)
    held = record_ids(conn, outlook)
    rebuild.apply(conn, rebuild.plan(conn, database_url))
    kept = record_ids(conn, outlook)
    assert len(kept) > len(held) / 2
    assert storage.record_by_id(conn, min(kept)).headline.startswith(
        "Microsoft Office Outlook"
    ) or (
        any(
            storage.record_by_id(conn, r).headline.startswith("Microsoft Office Outlook")
            for r in kept
        )
    )
    assert chromium not in kept


def _all_record_ids(conn):
    return [r[0] for r in conn.execute("select id from source_records order by id").fetchall()]
