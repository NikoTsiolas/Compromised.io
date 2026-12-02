"""Worker seam: alerts and the weekly digest for one reader (docs/api-email-and-teams.md, 1).

The rule: an incident naming a service on the reader's list is emailed at once only when its
verdict is Act now or Worth checking (ALERT_LEVELS); everything else, an incident with no
verdict included, waits for the weekly digest. One alert per account per incident, again only
when the verdict rises. Sending goes through the outbox, so a retry or a crash never sends twice.
"""

import dataclasses
import re
from datetime import timedelta

import pytest

from compromised import alerts, mail, notify, outbox
from tests.notify.conftest import SITE, inbox, reader
from tests.notify.helpers import NOW, incident, set_verdict

MONDAY_9 = NOW + timedelta(days=5, hours=-1)  # Monday 7 December 2026, 09:00 UTC


def run(store, settings, mailer, now=NOW):
    alerts.queue_alerts(store, settings, now)
    alerts.queue_digests(store, settings, now)
    outbox.send_due(store, mailer, now)


@pytest.fixture
def okta_reader(store):
    return reader(store, "reader@example.com", "okta")


def test_an_act_now_incident_naming_a_service_is_emailed_at_once(
    store, settings, mailer, sink, okta_reader
):
    event = incident(
        store, "Okta confirms support system breach", organization="Okta", organization_key="okta"
    )
    set_verdict(store, event, "act_now", reason="Passwords were taken, the company says.", ai=True)

    run(store, settings, mailer)

    [message] = inbox(sink)
    assert message["to"] == "reader@example.com"
    assert message["subject"] == "Act now: Okta named in a security incident"
    assert (
        "Act now: Okta, a service on your list, is named in a security incident." in message["text"]
    )
    assert "Okta confirms support system breach" in message["text"]
    assert 'Why "Act now": Passwords were taken, the company says.' in message["text"]
    assert "(This verdict was assessed with AI.)" in message["text"]
    assert "This does not mean your own account was affected." in message["text"]
    assert f"{SITE}/events/{event}" in message["text"]
    unsubscribe = message["headers"]["List-Unsubscribe"]
    assert re.fullmatch(rf"<{re.escape(SITE)}/email/unsubscribe\?token=[\w\-.]+>", unsubscribe)
    assert message["headers"]["List-Unsubscribe-Post"] == "List-Unsubscribe=One-Click"
    assert unsubscribe[1:-1] in message["text"]


def test_an_email_has_no_images_and_links_only_to_our_site(
    store, settings, mailer, sink, okta_reader
):
    event = incident(
        store,
        "Okta <script>alert(1)</script> & <img src=x>",
        organization="Okta",
        organization_key="okta",
    )
    set_verdict(store, event, "worth_checking")

    run(store, settings, mailer)

    [message] = inbox(sink)
    html = message["html"]
    assert "<img" not in html.lower() and "<script" not in html.lower()
    assert "&lt;script&gt;" in html
    assert all(url.startswith(SITE) for url in re.findall(r'href="([^"]+)"', html))
    assert all(url.startswith(SITE) for url in re.findall(r"https?://\S+", message["text"]))
    assert "\n" not in message["subject"]


@pytest.mark.parametrize("level", ["no_action", "not_enough_known", None])
def test_other_verdicts_and_no_verdict_wait_for_the_digest(
    store, settings, mailer, sink, okta_reader, level
):
    event = incident(store, "Okta outage", organization="Okta", organization_key="okta")
    if level:
        set_verdict(store, event, level)

    run(store, settings, mailer)

    assert inbox(sink) == []


def test_with_no_verdict_store_at_all_nothing_is_alerted(store, settings, mailer, sink):
    (existed,) = store.execute("select to_regclass('event_verdicts') is not null").fetchone()
    if existed:
        store.execute("alter table event_verdicts rename to event_verdicts_hidden")
    try:
        reader(store, "reader@example.com", "okta")
        incident(store, "Okta breach", organization="Okta", organization_key="okta")
        run(store, settings, mailer)
        assert inbox(sink) == []
    finally:
        if existed:
            store.execute("alter table event_verdicts_hidden rename to event_verdicts")


def test_an_incident_is_alerted_once_however_often_the_worker_runs(
    store, settings, mailer, sink, okta_reader
):
    event = incident(store, "Okta breach", organization="Okta", organization_key="okta")
    set_verdict(store, event, "act_now")

    for minutes in range(3):
        run(store, settings, mailer, NOW + timedelta(minutes=minutes))

    assert len(inbox(sink)) == 1


def test_a_rising_verdict_alerts_again_and_a_falling_one_does_not(
    store, settings, mailer, sink, okta_reader
):
    event = incident(store, "Okta breach", organization="Okta", organization_key="okta")
    set_verdict(store, event, "worth_checking")
    run(store, settings, mailer)
    set_verdict(store, event, "act_now")
    run(store, settings, mailer, NOW + timedelta(minutes=1))
    set_verdict(store, event, "worth_checking")
    run(store, settings, mailer, NOW + timedelta(minutes=2))

    assert [m["subject"].split(":")[0] for m in inbox(sink)] == ["Worth checking", "Act now"]


def test_a_failed_send_is_retried_with_the_same_idempotency_key(store, settings, sink, okta_reader):
    event = incident(store, "Okta breach", organization="Okta", organization_key="okta")
    set_verdict(store, event, "act_now")
    keys = []

    class Flaky:
        def __init__(self):
            self.calls = 0

        def send(self, message):
            self.calls += 1
            keys.append(message.idempotency_key)
            if self.calls == 1:
                raise mail.MailFailed("HTTP 500")
            mail.FileSink(sink).send(message)

    flaky = Flaky()
    alerts.queue_alerts(store, settings, NOW)
    outbox.send_due(store, flaky, NOW)
    outbox.send_due(store, flaky, NOW)  # not due yet: backing off
    outbox.send_due(store, flaky, NOW + timedelta(minutes=5))
    outbox.send_due(store, flaky, NOW + timedelta(minutes=10))

    assert len(inbox(sink)) == 1
    assert len(keys) == 2 and keys[0] == keys[1]


def test_a_crash_after_queueing_sends_once_and_clears_the_words(
    store, settings, mailer, sink, okta_reader
):
    event = incident(store, "Okta breach", organization="Okta", organization_key="okta")
    set_verdict(store, event, "act_now")
    alerts.queue_alerts(store, settings, NOW)
    alerts.queue_alerts(store, settings, NOW)  # the worker restarted before sending

    outbox.send_due(store, mailer, NOW)

    assert len(inbox(sink)) == 1
    row = store.execute(
        "select status, to_address, subject, text_body, html_body from mail_outbox"
    ).fetchone()
    assert row == ("sent", None, None, None, None)


def test_alerts_off_send_nothing_and_turning_on_never_alerts_older_incidents(
    store, settings, mailer, sink
):
    account = reader(store, "reader@example.com", "okta", alerts_on=False)
    old = incident(
        store,
        "Okta old breach",
        organization="Okta",
        organization_key="okta",
        first_seen=NOW - timedelta(hours=3),
    )
    set_verdict(store, old, "act_now")
    run(store, settings, mailer)
    assert inbox(sink) == []

    alerts.set_preferences(store, account, NOW - timedelta(hours=2), alerts=True)
    new = incident(store, "Okta new breach", organization="Okta", organization_key="okta")
    set_verdict(store, new, "act_now")
    run(store, settings, mailer)

    assert [m["text"].count(f"/events/{new}") for m in inbox(sink)] == [1]


def test_alert_levels_is_one_setting(store, settings, mailer, sink, okta_reader):
    event = incident(store, "Okta breach", organization="Okta", organization_key="okta")
    set_verdict(store, event, "worth_checking")

    run(store, dataclasses.replace(settings, alert_levels=("act_now",)), mailer)

    assert inbox(sink) == []


def test_only_incidents_naming_a_service_on_the_list_are_alerted(
    store, settings, mailer, sink, okta_reader
):
    other = incident(store, "GitHub breach", organization="GitHub", organization_key="github")
    commentary = incident(
        store, "Okta: lessons", organization="Okta", organization_key="okta", is_incident=False
    )
    set_verdict(store, other, "act_now")
    set_verdict(store, commentary, "act_now")

    run(store, settings, mailer)

    assert inbox(sink) == []


def test_several_services_named_are_said_in_one_alert(store, settings, mailer, sink):
    reader(store, "reader@example.com", "windows", "microsoft")
    event = incident(
        store, "Windows zero-day exploited", organization="Windows", organization_key="windows"
    )
    set_verdict(store, event, "act_now")

    run(store, settings, mailer)

    [message] = inbox(sink)
    assert message["subject"] == "Act now: Windows and 1 more named in a security incident"
    assert "Windows and 1 other service on your list are named" in message["text"]


# --- the weekly digest --------------------------------------------------------------------------


def test_the_digest_lists_the_weeks_incidents_by_verdict_on_monday_morning(
    store, settings, mailer, sink
):
    reader(store, "reader@example.com", "okta", "github", alerts_on=False, digest_on=True)
    a = incident(store, "Okta breach", organization="Okta", organization_key="okta")
    b = incident(
        store,
        "GitHub outage",
        organization="GitHub",
        organization_key="github",
        first_seen=NOW - timedelta(days=1),
    )
    c = incident(
        store,
        "Okta phishing wave",
        organization="Okta",
        organization_key="okta",
        first_seen=NOW + timedelta(days=2),
    )
    incident(
        store,
        "Okta last month",
        organization="Okta",
        organization_key="okta",
        first_seen=NOW - timedelta(days=30),
    )
    set_verdict(store, a, "act_now")
    set_verdict(store, c, "no_action")

    run(store, settings, mailer, MONDAY_9 - timedelta(hours=2))  # Monday 07:00: not yet
    assert inbox(sink) == []
    run(store, settings, mailer, MONDAY_9)
    run(store, settings, mailer, MONDAY_9 + timedelta(hours=3))  # the same week: nothing more

    [message] = inbox(sink)
    assert message["subject"] == "Your week on Compromised: 3 incidents involving your services"
    text = message["text"]
    assert text.index("Act now") < text.index("No action needed") < text.index("No verdict yet")
    assert "Okta breach (Okta)" in text and "GitHub outage (GitHub)" in text
    assert "last month" not in text
    for event in (a, b, c):
        assert f"{SITE}/events/{event}" in text
    assert "None of this means your own accounts were affected." in text
    assert "Stop the weekly email:" in text and "List-Unsubscribe" in message["headers"]


def test_an_empty_week_sends_no_digest(store, settings, mailer, sink):
    reader(store, "reader@example.com", "okta", alerts_on=False, digest_on=True)
    incident(store, "GitHub outage", organization="GitHub", organization_key="github")

    run(store, settings, mailer, MONDAY_9)

    assert inbox(sink) == []


def test_the_notification_pass_runs_every_step(store, settings, mailer, sink, okta_reader):
    event = incident(store, "Okta breach", organization="Okta", organization_key="okta")
    set_verdict(store, event, "act_now")

    import asyncio

    asyncio.run(notify.run(store, settings, NOW, mailer=mailer))

    assert len(inbox(sink)) == 1


def test_an_email_unsent_for_20_hours_is_dropped_not_sent_late(
    store, settings, mailer, sink, okta_reader
):
    event = incident(store, "Okta breach", organization="Okta", organization_key="okta")
    set_verdict(store, event, "act_now")
    alerts.queue_alerts(store, settings, NOW)  # queued while no provider was configured

    outbox.send_due(store, mailer, NOW + timedelta(hours=21))

    assert inbox(sink) == []
    assert store.execute("select status, to_address from mail_outbox").fetchone() == (
        "failed",
        None,
    )
