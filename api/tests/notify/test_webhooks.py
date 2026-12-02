"""Worker seam: posting to team chat channels through incoming webhooks.

The URL is untrusted input that makes the server send requests, so: only allow-listed hosts
(Slack, Microsoft Teams Workflows), HTTPS on 443, every resolved address public, no redirect
followed, capped sizes. Message text from feeds is escaped for Slack mrkdwn and kept out of
Markdown in Teams cards. A channel that keeps failing, or is gone, is disabled.
"""

import dataclasses
import io
import json
import logging
from datetime import timedelta

import httpx
import pytest

from compromised import logs, teams, webhooks
from tests.notify.conftest import SITE, reader
from tests.notify.helpers import NOW, incident, set_verdict

SLACK = "https://hooks.slack.com/services/T0000/B0000/abcdefghijklmnopqrstuvwx"
TEAMS = (
    "https://default1234.56.environment.api.powerplatform.com/powerautomate/automations/direct/"
    "workflows/0a1b/triggers/manual/paths/invoke?api-version=1&sp=%2Ftriggers&sv=1.0&sig=s3cr3tSig"
)
LOGIC = "https://prod-12.westeurope.logic.azure.com:443/workflows/abc/triggers/manual/paths/invoke?sig=x"
PUBLIC = ["203.0.113.10"]  # documentation range stands in for a public address below


def public(host):
    return ["52.1.2.3"]


class Recorder:
    """A transport that records requests and answers with ``status``."""

    def __init__(self, status=200, headers=None, body=b"ok"):
        self.requests: list[httpx.Request] = []
        self.status, self.headers, self.body = status, headers or {}, body

    def __call__(self, request):
        self.requests.append(request)
        return httpx.Response(self.status, headers=self.headers, content=self.body)

    @property
    def transport(self):
        return httpx.MockTransport(self)


async def post(url, payload=None, *, resolver=public, recorder=None):
    recorder = recorder or Recorder()
    outcome = await webhooks.post(
        url,
        payload or {"text": "hi"},
        user_agent="test",
        resolver=resolver,
        transport=recorder.transport,
    )
    return outcome, recorder


# --- the allow-list -----------------------------------------------------------------------------


@pytest.mark.parametrize(("kind", "url"), [("slack", SLACK), ("teams", TEAMS), ("teams", LOGIC)])
def test_slack_and_teams_webhook_addresses_are_accepted(kind, url):
    assert webhooks.check_url(kind, url) == url


@pytest.mark.parametrize(
    ("kind", "url"),
    [
        ("slack", "http://hooks.slack.com/services/T/B/x"),
        ("slack", "https://evil.example/services/T/B/x"),
        ("slack", "https://hooks.slack.com.evil.example/services/T/B/x"),
        ("slack", "https://evilhooks.slack.com/services/T/B/x"),
        ("slack", "https://hooks.slack.com@evil.example/services/T/B/x"),
        ("slack", "https://user:pass@hooks.slack.com/services/T/B/x"),
        ("slack", "https://hooks.slack.com:8443/services/T/B/x"),
        ("slack", "https://hooks.slack.com/"),
        ("slack", "https://hooks.slack.com/services/T/B/x#frag"),
        ("slack", "https://hooks.slack.com/services/T/B/x\nHost: evil"),
        ("slack", "https://hooks.slack-gov.com/services/T/B/x"),
        ("slack", "https://127.0.0.1/services/T/B/x"),
        ("slack", "https://[::1]/services/T/B/x"),
        ("teams", "https://outlook.webhook.office.com/webhookb2/abc"),
        ("teams", "https://x.environment.api.powerplatform.com.evil.example/p"),
        ("teams", "https://.logic.azure.com/workflows/x"),
        ("teams", "https://logic.azure.com/workflows/x"),
        ("teams", SLACK),
        ("slack", TEAMS),
        ("slack", "file:///etc/passwd"),
        ("slack", "https://hooks.slack.com/" + "a" * 3000),
    ],
)
def test_any_other_address_is_refused(kind, url):
    with pytest.raises(webhooks.InvalidWebhook):
        webhooks.check_url(kind, url)


async def test_a_host_off_the_allow_list_is_never_contacted():
    outcome, recorder = await post("https://evil.example/services/x")

    assert not outcome.ok and outcome.permanent
    assert recorder.requests == []


@pytest.mark.parametrize(
    "address",
    [
        "127.0.0.1",
        "10.0.0.5",
        "172.16.3.4",
        "192.168.1.1",
        "169.254.169.254",
        "100.64.0.1",
        "0.0.0.0",
        "224.0.0.1",
        "::1",
        "fe80::1",
        "fd00::1",
        "::ffff:10.0.0.1",
    ],
)
async def test_a_host_resolving_to_a_private_or_link_local_address_is_never_contacted(address):
    outcome, recorder = await post(SLACK, resolver=lambda host: ["52.1.2.3", address])

    assert not outcome.ok and outcome.permanent
    assert recorder.requests == []


async def test_a_redirect_is_never_followed():
    recorder = Recorder(302, headers={"Location": "http://169.254.169.254/latest/meta-data"})

    outcome, _ = await post(SLACK, recorder=recorder)

    assert not outcome.ok
    assert [str(r.url) for r in recorder.requests] == [SLACK]


async def test_a_message_over_the_size_cap_is_not_sent():
    outcome, recorder = await post(SLACK, {"text": "x" * (webhooks.MAX_SEND + 1)})

    assert not outcome.ok and recorder.requests == []


async def test_a_successful_post_sends_our_json_over_https():
    outcome, recorder = await post(TEAMS, {"type": "message"})

    assert outcome.ok
    [request] = recorder.requests
    assert request.method == "POST" and request.url.scheme == "https"
    assert json.loads(request.content) == {"type": "message"}


@pytest.mark.parametrize(
    ("status", "permanent"), [(404, True), (410, True), (403, True), (500, False), (429, False)]
)
async def test_failures_say_whether_the_channel_is_gone(status, permanent):
    outcome, _ = await post(SLACK, recorder=Recorder(status, body=b"no_service"))

    assert not outcome.ok and outcome.permanent is permanent


async def test_a_connection_failure_reason_never_quotes_the_address():
    def refuse(request):
        raise httpx.ConnectError(f"cannot connect to {request.url}")

    outcome = await webhooks.post(
        SLACK, {}, user_agent="t", resolver=public, transport=httpx.MockTransport(refuse)
    )

    assert not outcome.ok and "slack" not in (outcome.reason or "").lower()


# --- messages -----------------------------------------------------------------------------------


def test_feed_text_cannot_mention_link_or_format_in_slack():
    payload = webhooks.message(
        "slack",
        title="Act now",
        headline="<!channel> <https://evil.example|click> & more",
        line="Your tool: <@U123>",
        url=f"{SITE}/events/1",
        link_text="Open on Compromised",
    )
    text = payload["blocks"][0]["text"]["text"]

    assert "&lt;!channel&gt;" in text and "&lt;https://evil.example|click&gt;" in text
    assert "&amp; more" in text and "&lt;@U123&gt;" in text
    assert text.count("<") == 1  # our own link only
    assert f"<{SITE}/events/1|Open on Compromised>" in text
    assert payload["blocks"][0]["text"]["verbatim"] is True
    assert "<" not in payload["text"]


def test_feed_text_in_teams_is_plain_text_and_links_go_to_our_site():
    payload = webhooks.message(
        "teams",
        title="Worth checking",
        headline="[click](https://evil.example) **bold** {{DATE(2026-01-01T00:00:00Z)}}",
        line="",
        url=f"{SITE}/events/1",
        link_text="Open on Compromised",
    )
    card = payload["attachments"][0]["content"]
    [headline] = [b for b in card["body"] if b["type"] == "RichTextBlock"]

    assert headline["inlines"][0]["type"] == "TextRun"
    assert "{{" not in headline["inlines"][0]["text"]
    assert all(b["type"] != "TextBlock" or "evil" not in b["text"] for b in card["body"])
    assert card["actions"] == [
        {"type": "Action.OpenUrl", "title": "Open on Compromised", "url": f"{SITE}/events/1"}
    ]


# --- delivery in the worker ---------------------------------------------------------------------


@pytest.fixture
def team(store, settings):
    owner = reader(store, "owner@example.com", alerts_on=False)
    team_id = teams.create(store, owner, "Riverside Dental", NOW - timedelta(days=1))
    teams.add_tools(store, owner, team_id, [("okta", "Okta")], NOW, all_or_nothing=True)
    vault = webhooks.Vault(settings.webhook_encryption_keys)
    channel = teams.add_channel(
        store, vault, owner, team_id, "slack", SLACK, None, NOW - timedelta(days=1)
    )
    return team_id, channel["id"], vault


async def deliver(store, settings, vault, recorder, now=NOW):
    teams.queue_posts(store, settings, now)
    return await teams.send_posts(
        store, settings, vault, now, resolver=public, transport=recorder.transport
    )


async def test_an_act_now_incident_naming_a_tool_is_posted_once(store, settings, team):
    _, _, vault = team
    event = incident(store, "Okta <b>breach</b>", organization="Okta", organization_key="okta")
    set_verdict(store, event, "act_now")
    recorder = Recorder()

    await deliver(store, settings, vault, recorder)
    await deliver(store, settings, vault, recorder, NOW + timedelta(minutes=1))

    [request] = recorder.requests
    text = json.loads(request.content)["blocks"][0]["text"]["text"]
    assert text.startswith("*Act now* · Okta &lt;b&gt;breach&lt;/b&gt;")
    assert "Your tool: Okta" in text and f"{SITE}/events/{event}" in text


async def test_incidents_known_only_from_ransomware_live_are_not_posted(store, settings, team):
    _, _, vault = team
    only = incident(
        store,
        "Okta listed by a gang",
        organization="Okta",
        organization_key="okta",
        sources=("ransomware-live",),
    )
    both = incident(
        store,
        "Okta confirms attack",
        organization="Okta",
        organization_key="okta",
        sources=("ransomware-live", "bleepingcomputer"),
    )
    set_verdict(store, only, "act_now")
    set_verdict(store, both, "act_now")
    recorder = Recorder()

    await deliver(store, settings, vault, recorder)

    [request] = recorder.requests
    assert f"/events/{both}" in request.content.decode()
    recorder = Recorder()
    allowed = dataclasses.replace(settings, team_excluded_sources=frozenset())
    await deliver(store, allowed, vault, recorder, NOW + timedelta(minutes=1))
    assert len(recorder.requests) == 1  # the excluded one, now that nothing is excluded


async def test_a_channel_that_is_gone_is_disabled_at_once(store, settings, team):
    team_id, channel_id, vault = team
    event = incident(store, "Okta breach", organization="Okta", organization_key="okta")
    set_verdict(store, event, "act_now")

    await deliver(store, settings, vault, Recorder(404, body=b"no_service"))

    channel = teams.channel(store, team_id, channel_id)
    assert channel["status"] == "disabled"
    assert channel["disabled_reason"] == "The channel refused our posts (it may have been deleted)."


async def test_a_channel_failing_five_times_in_a_row_is_disabled(store, settings, team):
    team_id, channel_id, vault = team
    for n in range(5):
        event = incident(store, f"Okta breach {n}", organization="Okta", organization_key="okta")
        set_verdict(store, event, "act_now")

    await deliver(store, settings, vault, Recorder(500))

    channel = teams.channel(store, team_id, channel_id)
    assert channel["status"] == "disabled"
    assert channel["disabled_reason"] == "Posting failed 5 times in a row."


async def test_a_team_gets_at_most_20_posts_an_hour(store, settings, team):
    _, _, vault = team
    for n in range(25):
        event = incident(store, f"Okta breach {n}", organization="Okta", organization_key="okta")
        set_verdict(store, event, "worth_checking")
    recorder = Recorder()

    await deliver(store, settings, vault, recorder)
    assert len(recorder.requests) == 20
    await deliver(store, settings, vault, recorder, NOW + timedelta(minutes=61))
    assert len(recorder.requests) == 25


async def test_the_webhook_address_never_reaches_a_log(store, settings, team, caplog):
    _, _, vault = team
    event = incident(store, "Okta breach", organization="Okta", organization_key="okta")
    set_verdict(store, event, "act_now")
    stream = io.StringIO()
    handler = logging.StreamHandler(stream)
    handler.setFormatter(logs.JsonFormatter([]))
    root = logging.getLogger()
    root.addHandler(handler)
    root.setLevel(logging.INFO)

    def explode(request):
        raise httpx.ConnectError(f"failed for {request.url}")

    try:
        teams.queue_posts(store, settings, NOW)
        await teams.send_posts(
            store, settings, vault, NOW, resolver=public, transport=httpx.MockTransport(explode)
        )
        logging.getLogger("x").warning("leak %s", SLACK)  # even if something tried
    finally:
        root.removeHandler(handler)

    output = stream.getvalue()
    assert "team post failed" in output
    assert "abcdefghijklmnopqrstuvwx" not in output and "T0000/B0000" not in output


def test_the_url_is_stored_only_encrypted(store, team):
    _, channel_id, _ = team
    (sealed,) = store.execute(
        "select url_encrypted from team_channels where id = %s", (channel_id,)
    ).fetchone()
    dump = store.execute("select to_jsonb(c)::text from team_channels c").fetchone()[0]

    assert SLACK.encode() not in bytes(sealed)
    assert "abcdefghijklmnopqrstuvwx" not in dump
