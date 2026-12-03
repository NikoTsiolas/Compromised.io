"""The seam between the two halves of version 1: verdicts written by the incident-substance
pipeline (pipeline.scope and pipeline.verdict, stored in ``event_verdicts`` by migration 018) are
the verdicts the email alerts and the weekly digest read (compromised.verdicts).

No verdict is written by hand here: each one comes from storing synthetic source records the way
the worker does, and, for the model, from ``verdict.Assessor`` behind a fake client. Every headline
and excerpt is synthetic; none describes a real incident.
"""

from datetime import timedelta

from compromised import alerts, outbox, storage, verdicts
from compromised.pipeline import scope, verdict
from tests.notify.conftest import inbox, reader
from tests.pipeline.test_incident_substance import AT, record
from tests.pipeline.test_incident_substance import store as ingest
from tests.pipeline.test_verdict import FakeAssessor

PERSONAL = (
    "Okta confirms data breach after hackers stole customer records",
    "Okta says hackers stole customers' names, email addresses and phone numbers.",
)
PASSWORDS = (
    "Okta breach: hackers stole customer passwords",
    "Hackers breached Okta and stole usernames and hashed passwords.",
)
NOTHING_SAID = (
    "Okta confirms cyberattack",
    "Okta said it detected suspicious activity in its IT environment.",
)
SOON = AT + timedelta(hours=1)


def run(conn, settings, mailer, now):
    alerts.queue_alerts(conn, settings, now)
    alerts.queue_digests(conn, settings, now)
    outbox.send_due(conn, mailer, now)


def test_the_alert_reads_the_real_verdict_store_not_the_fallback(store):
    # The migrations made the table; the adapter must pick it, not an events column.
    assert store.execute("select to_regclass('event_verdicts') is not null").fetchone()[0]
    sql = verdicts._source(store)
    assert sql is not None and "from event_verdicts" in sql


def test_a_pipeline_verdict_is_alerted_and_a_rise_alerts_again(store, settings, mailer, sink):
    reader(store, "reader@example.com", "okta", at=AT - timedelta(hours=1))
    event = ingest(store, record("bleepingcomputer", *PERSONAL))
    row = storage.verdict_of(store, event)
    assert (row["level"], row["ai_assisted"]) == ("worth_checking", False)
    assert verdicts.levels(store, [event]) == {event: "worth_checking"}

    run(store, settings, mailer, SOON)
    [first] = inbox(sink)
    assert first["subject"] == "Worth checking: Okta named in a security incident"
    assert f'Why "Worth checking": {verdict.REASONS["personal"]}' in first["text"]
    assert "assessed with AI" not in first["text"]

    # New evidence on the same incident: passwords taken, so the rules (and their floor) say
    # Act now. The rise is alerted once more; running again sends nothing.
    storage.insert_record(store, record("securityweek", *PASSWORDS, hours=2), event)
    scope.refresh_event(store, event)
    assert storage.verdict_of(store, event)["level"] == "act_now"
    run(store, settings, mailer, SOON + timedelta(hours=2))
    run(store, settings, mailer, SOON + timedelta(hours=3))

    assert [m["subject"] for m in inbox(sink)] == [
        "Worth checking: Okta named in a security incident",
        "Act now: Okta named in a security incident",
    ]
    assert verdict.REASONS["credentials"] in inbox(sink)[1]["text"]


def test_the_rules_floor_holds_against_the_model_in_what_the_alert_sees(
    store, settings, mailer, sink
):
    reader(store, "reader@example.com", "okta", at=AT - timedelta(hours=1))
    event = ingest(store, record("bleepingcomputer", *PASSWORDS))
    assert storage.verdict_of(store, event)["floor"] == "act_now"

    model = FakeAssessor({"level": "worth_checking", "reason": "Only usernames were taken."})
    outcome = verdict.Assessor(model, daily_cap=10, clock=lambda: SOON).assess(store, event)
    assert outcome.reason == "rejected"
    assert verdicts.levels(store, [event]) == {event: "act_now"}

    run(store, settings, mailer, SOON)
    [message] = inbox(sink)
    assert message["subject"] == "Act now: Okta named in a security incident"
    assert "Only usernames" not in message["text"]
    assert "assessed with AI" not in message["text"]


def test_a_model_raise_is_alerted_with_its_reason_and_the_ai_label(store, settings, mailer, sink):
    reader(store, "reader@example.com", "okta", at=AT - timedelta(hours=1))
    event = ingest(store, record("bleepingcomputer", *PERSONAL))
    model = FakeAssessor({"level": "act_now", "reason": "Contact details were taken in bulk."})
    assert verdict.Assessor(model, daily_cap=10, clock=lambda: SOON).assess(store, event).assessed

    run(store, settings, mailer, SOON)
    [message] = inbox(sink)
    assert message["subject"] == "Act now: Okta named in a security incident"
    assert 'Why "Act now": Contact details were taken in bulk.' in message["text"]
    assert "(This verdict was assessed with AI.)" in message["text"]


def test_a_verdict_below_the_alert_levels_waits_for_the_digest(store, settings, mailer, sink):
    reader(
        store, "reader@example.com", "okta", alerts_on=True, digest_on=True, at=AT - timedelta(1)
    )
    event = ingest(store, record("therecord", *NOTHING_SAID))
    assert verdicts.levels(store, [event]) == {event: "not_enough_known"}

    run(store, settings, mailer, SOON)
    assert inbox(sink) == []

    monday = AT + timedelta(days=7 - AT.weekday(), hours=-AT.hour + 9)  # next Monday, 09:00 UTC
    run(store, settings, mailer, monday)
    [digest] = inbox(sink)
    assert digest["subject"].startswith("Your week on Compromised: 1 incident")
    assert "Not enough known yet" in digest["text"]
    assert f"/events/{event}" in digest["text"]
