"""HTTP API seam: email preferences, unsubscribing, teams, chat channels, colleagues' double
opt-in, the admin summary, and teams in export and deletion (docs/api-email-and-teams.md)."""

import io
import json
import logging
import re
from datetime import timedelta

import httpx
import psycopg
import pytest

from compromised import alerts, config, logs, mail, outbox, teams
from tests.api.accounts import SITE, Browser, messages_to, new_binding, sign_in
from tests.conftest import TEST_DATABASE_URL
from tests.notify.helpers import incident, set_verdict

SLACK = "https://hooks.slack.com/services/T0000/B0000/abcdefghijklmnopqrstuvwx"
SECRET_PART = "abcdefghijklmnopqrstuvwx"
CONFIRM = re.compile(re.escape(SITE) + r"/teams/confirm#token=([A-Za-z0-9_\-]+)")
NEVER = re.compile(re.escape(SITE) + r"/email/never#token=([A-Za-z0-9_\-.]+)")
UNSUBSCRIBE = re.compile(re.escape(SITE) + r"/email/unsubscribe\?token=([A-Za-z0-9_\-.]+)")


@pytest.fixture
def owner(api, mail_dir, store):
    return sign_in(api, mail_dir, "owner@example.com")


def create_team(api, browser, name="Riverside Dental"):
    response = api.post("/v1/teams", json={"name": name}, headers=browser.headers())
    assert response.status_code == 201, response.text
    return response.json()


def invite(api, browser, team_id, address):
    return api.post(
        f"/v1/teams/{team_id}/recipients", json={"email": address}, headers=browser.headers()
    )


def sent(mail_dir, address):
    """Messages to ``address`` once the worker has sent what the API queued."""
    with psycopg.connect(TEST_DATABASE_URL, autocommit=True) as conn:
        (latest,) = conn.execute(
            "select max(next_attempt_at) from mail_outbox where status = 'pending'"
        ).fetchone()
        if latest is not None:
            outbox.send_due(conn, mail.FileSink(mail_dir), latest)
    return messages_to(mail_dir, address)


class Recorder:
    def __init__(self, status=200):
        self.requests, self.status = [], status

    def __call__(self, request):
        self.requests.append(request)
        return httpx.Response(self.status, content=b"ok")


@pytest.fixture
def chat(api):
    recorder = Recorder()
    api.app.state.webhook_resolver = lambda host: ["52.1.2.3"]
    api.app.state.webhook_transport = httpx.MockTransport(recorder)
    return recorder


@pytest.fixture
def log_lines():
    stream = io.StringIO()
    handler = logging.StreamHandler(stream)
    handler.setFormatter(logs.JsonFormatter([]))
    root = logging.getLogger()
    root.addHandler(handler)
    previous = root.level
    root.setLevel(logging.DEBUG)
    yield stream
    root.removeHandler(handler)
    root.setLevel(previous)


# --- a reader's email preferences ---------------------------------------------------------------


def test_email_starts_off_and_the_reader_turns_it_on(api, owner):
    first = api.get("/v1/account/email", headers=owner.headers())
    changed = api.put("/v1/account/email", json={"alerts": True}, headers=owner.headers())

    assert first.json() == {
        "alerts": False,
        "digest": False,
        "alert_levels": ["act_now", "worth_checking"],
        "digest_day": "monday",
        "sending": True,
    }
    assert changed.status_code == 200
    assert changed.json()["alerts"] is True and changed.json()["digest"] is False


def test_changing_email_needs_the_forgery_token(api, owner):
    forged = api.put("/v1/account/email", json={"alerts": True}, headers=owner.headers(csrf=False))

    assert forged.status_code == 403
    assert api.get("/v1/account/email", headers=owner.headers()).json()["alerts"] is False


def test_unsubscribing_from_an_alert_needs_no_sign_in(api, owner, mail_dir, store, clock):
    api.put("/v1/account/email", json={"alerts": True}, headers=owner.headers())
    api.post("/v1/account/services", json={"key": "okta"}, headers=owner.headers())
    event = incident(
        store,
        "Okta breach",
        organization="Okta",
        organization_key="okta",
        first_seen=clock() + timedelta(minutes=1),
    )
    set_verdict(store, event, "act_now")
    settings = config.load()
    alerts.queue_alerts(store, settings, clock() + timedelta(minutes=2))
    outbox.send_due(store, mail.FileSink(mail_dir), clock() + timedelta(minutes=2))
    [message] = [m for m in sent(mail_dir, "owner@example.com") if "Okta" in m["subject"]]
    token = UNSUBSCRIBE.search(message["text"]).group(1)

    stopped = api.post("/v1/email/unsubscribe", json={"token": token})
    again = api.post("/v1/email/unsubscribe", json={"token": token})
    tampered = api.post("/v1/email/unsubscribe", json={"token": token[:-2] + "xx"})

    assert stopped.status_code == 200 and stopped.json() == {"stopped": "alerts", "team": None}
    assert again.status_code == 200
    assert tampered.status_code == 400
    assert api.get("/v1/account/email", headers=owner.headers()).json()["alerts"] is False


@pytest.mark.parametrize("token", ["", "abc", "a.b", "x" * 500, "u:alerts:1"])
def test_an_unsubscribe_token_that_is_not_ours_is_refused(api, owner, token):
    assert api.post("/v1/email/unsubscribe", json={"token": token}).status_code == 400


# --- teams --------------------------------------------------------------------------------------


def test_a_signed_in_reader_creates_a_team_and_owns_it(api, owner):
    team = create_team(api, owner)

    assert team["name"] == "Riverside Dental" and team["role"] == "owner"
    assert [(m["role"], m["you"], m["email"]) for m in team["members"]] == [
        ("owner", True, "owner@example.com")
    ]
    assert team["delivery"] == {
        "chat_levels": ["act_now", "worth_checking"],
        "excluded_sources": ["ransomware-live"],
    }
    listed = api.get("/v1/teams", headers=owner.headers()).json()["teams"]
    assert [(t["name"], t["role"], t["members"]) for t in listed] == [
        ("Riverside Dental", "owner", 1)
    ]


@pytest.mark.parametrize(
    "name",
    [
        "",
        " ",
        "Buy now at evil.com",
        "https://evil",
        "www evil",
        "x" * 61,
        "Mail me@evil",
        "<b>Team</b>",
    ],
)
def test_a_team_name_cannot_carry_a_link(api, owner, name):
    response = api.post("/v1/teams", json={"name": name}, headers=owner.headers())

    assert response.status_code == 422
    assert response.json()["detail"] == "Use the company's name, without a web address."


def test_signed_out_and_other_accounts_cannot_see_a_team(api, owner, mail_dir):
    team = create_team(api, owner)
    stranger = sign_in(api, mail_dir, "stranger@example.com")

    assert api.get(f"/v1/teams/{team['id']}").status_code == 401
    assert api.get(f"/v1/teams/{team['id']}", headers=stranger.headers()).status_code == 404
    assert api.delete(f"/v1/teams/{team['id']}", headers=stranger.headers()).status_code == 404


def test_the_last_owner_cannot_step_down_or_leave(api, owner):
    team = create_team(api, owner)
    me = team["members"][0]["id"]

    demote = api.patch(
        f"/v1/teams/{team['id']}/members/{me}", json={"role": "member"}, headers=owner.headers()
    )
    leave = api.delete(f"/v1/teams/{team['id']}/members/{me}", headers=owner.headers())

    assert (demote.status_code, leave.status_code) == (409, 409)


def test_tools_are_kept_like_my_services(api, owner):
    team = create_team(api, owner)
    base = f"/v1/teams/{team['id']}/tools"

    added = api.post(base, json={"key": "okta"}, headers=owner.headers())
    named = api.post(base, json={"name": "Acme Payroll"}, headers=owner.headers())
    imported = api.post(
        f"{base}/import",
        json={"names": ["okta", "GitHub", "Acme Payroll"]},
        headers=owner.headers(),
    )

    assert added.status_code == 201 and added.json()["name"] == "Okta"
    assert named.json()["key"] is None
    assert [t["name"] for t in imported.json()["tools"]] == ["Okta", "GitHub", "Acme Payroll"]
    tools = api.get(f"/v1/teams/{team['id']}", headers=owner.headers()).json()["tools"]
    assert [t["name"] for t in tools] == ["Okta", "Acme Payroll", "GitHub"]
    removed = api.delete(f"{base}/{tools[0]['id']}", headers=owner.headers())
    assert removed.status_code == 204


# --- chat channels ------------------------------------------------------------------------------


def test_a_webhook_url_is_never_returned_or_logged(api, owner, log_lines):
    team = create_team(api, owner)

    created = api.post(
        f"/v1/teams/{team['id']}/channels",
        json={"kind": "slack", "url": SLACK, "label": "it alerts"},
        headers=owner.headers(),
    )
    detail = api.get(f"/v1/teams/{team['id']}", headers=owner.headers())
    refused = api.post(
        f"/v1/teams/{team['id']}/channels",
        json={"kind": "slack", "url": SLACK.replace("hooks.slack.com", "evil.example")},
        headers=owner.headers(),
    )

    assert created.status_code == 201
    channel = created.json()
    assert channel["url_hint"] == "hooks.slack.com/…uvwx"
    assert channel["label"] == "it alerts" and channel["status"] == "active"
    assert "url" not in channel
    for text in (created.text, detail.text, refused.text, log_lines.getvalue()):
        assert SECRET_PART not in text
    assert refused.status_code == 422
    assert (
        refused.json()["detail"] == "Paste the webhook address Slack or Microsoft Teams gave you."
    )


CHANNEL_NAME = "Use the channel's name, without a web address."


@pytest.mark.parametrize(
    ("typed", "stored"),
    [
        ("#it-alerts", "#it-alerts"),
        ("# it-alerts", "#it-alerts"),
        ("  #security_news ", "#security_news"),
        ("it alerts", "it alerts"),
        ("IT & Security", "IT & Security"),
    ],
)
def test_a_channel_name_may_start_with_a_hash(api, owner, typed, stored):
    team = create_team(api, owner)

    response = api.post(
        f"/v1/teams/{team['id']}/channels",
        json={"kind": "slack", "url": SLACK, "label": typed},
        headers=owner.headers(),
    )

    assert response.status_code == 201
    assert response.json()["label"] == stored


@pytest.mark.parametrize(
    "label",
    [
        "",
        "#",
        "# ",
        "##it-alerts",
        "it#alerts",
        "#evil.com",
        "#https://evil",
        "#www-evil",
        "#mail me@evil",
        "#" + "x" * 60,
        "#<b>alerts</b>",
        "#alerts\u0007",
    ],
)
def test_a_channel_name_cannot_carry_a_link(api, owner, label):
    team = create_team(api, owner)

    response = api.post(
        f"/v1/teams/{team['id']}/channels",
        json={"kind": "slack", "url": SLACK, "label": label},
        headers=owner.headers(),
    )

    assert response.status_code == 422
    assert response.json()["detail"] == CHANNEL_NAME


@pytest.mark.parametrize("name", ["#Riverside", "Riverside_Dental"])
def test_a_team_name_still_refuses_channel_characters(api, owner, name):
    response = api.post("/v1/teams", json={"name": name}, headers=owner.headers())

    assert response.status_code == 422
    assert response.json()["detail"] == "Use the company's name, without a web address."


@pytest.mark.parametrize(
    "url",
    [
        "http://hooks.slack.com/services/T/B/x",
        "https://169.254.169.254/latest/meta-data",
        "https://localhost/services/x",
        "https://hooks.slack.com.evil.example/services/T/B/x",
        "https://outlook.webhook.office.com/webhookb2/abc",
    ],
)
def test_a_channel_off_the_allow_list_is_refused(api, owner, url):
    team = create_team(api, owner)
    response = api.post(
        f"/v1/teams/{team['id']}/channels",
        json={"kind": "slack", "url": url},
        headers=owner.headers(),
    )

    assert response.status_code == 422


def test_the_test_post_reaches_the_channel_and_is_rate_limited(api, owner, chat):
    team = create_team(api, owner)
    channel = api.post(
        f"/v1/teams/{team['id']}/channels",
        json={"kind": "slack", "url": SLACK},
        headers=owner.headers(),
    ).json()
    test = f"/v1/teams/{team['id']}/channels/{channel['id']}/test"

    answers = [api.post(test, headers=owner.headers()) for _ in range(6)]

    assert [a.status_code for a in answers] == [200] * 5 + [429]
    assert answers[0].json() == {"ok": True}
    body = json.loads(chat.requests[0].content)
    assert "Test from Compromised" in body["blocks"][0]["text"]["text"]
    assert "Riverside Dental" in body["blocks"][0]["text"]["text"]
    assert str(chat.requests[0].url) == SLACK


def test_a_test_post_to_a_private_address_is_refused_without_contact(api, owner, chat):
    api.app.state.webhook_resolver = lambda host: ["10.0.0.7"]
    team = create_team(api, owner)
    channel = api.post(
        f"/v1/teams/{team['id']}/channels",
        json={"kind": "slack", "url": SLACK},
        headers=owner.headers(),
    ).json()

    answer = api.post(
        f"/v1/teams/{team['id']}/channels/{channel['id']}/test", headers=owner.headers()
    )

    assert answer.json() == {"ok": False, "reason": "The channel's address is not allowed."}
    assert chat.requests == []
    detail = api.get(f"/v1/teams/{team['id']}", headers=owner.headers()).json()
    assert detail["channels"][0]["status"] == "disabled"
    enabled = api.post(
        f"/v1/teams/{team['id']}/channels/{channel['id']}/enable", headers=owner.headers()
    )
    assert enabled.json()["status"] == "active" and enabled.json()["failures"] == 0


def test_members_see_neither_channels_nor_addresses(api, owner, mail_dir, store):
    team = create_team(api, owner)
    api.post(
        f"/v1/teams/{team['id']}/channels",
        json={"kind": "slack", "url": SLACK},
        headers=owner.headers(),
    )
    member = join(api, owner, mail_dir, team["id"], "member@example.com")

    seen = api.get(f"/v1/teams/{team['id']}", headers=member.headers()).json()

    assert seen["role"] == "member"
    assert seen["channels"] == [] and seen["recipients"] == []
    assert all("email" not in m for m in seen["members"])
    assert api.get(f"/v1/teams/{team['id']}/summary", headers=member.headers()).status_code == 403
    tool = api.post(f"/v1/teams/{team['id']}/tools", json={"key": "okta"}, headers=member.headers())
    assert tool.status_code == 403


# --- colleagues: double opt-in ------------------------------------------------------------------


def join(api, owner, mail_dir, team_id, address):
    """Invite ``address``, sign it in and confirm: it becomes a member."""
    assert invite(api, owner, team_id, address).status_code == 201
    token = CONFIRM.search(sent(mail_dir, address)[-1]["text"]).group(1)
    browser = sign_in(api, mail_dir, address)
    confirmed = api.post(
        "/v1/teams/invitations/confirm", json={"token": token}, headers=browser.headers()
    )
    assert confirmed.json()["member"] is True, confirmed.text
    return browser


def test_an_invited_address_gets_exactly_one_confirmation_email(api, owner, mail_dir):
    team = create_team(api, owner)

    first = invite(api, owner, team["id"], "Sam@Example.com")
    again = invite(api, owner, team["id"], "sam@example.com")

    assert first.status_code == 201 and first.json()["status"] == "pending"
    assert again.json()["id"] == first.json()["id"]
    [message] = sent(mail_dir, "sam@example.com")
    assert message["subject"] == "Confirm weekly security emails for Riverside Dental"
    assert "Nothing will be sent unless you confirm:" in message["text"]
    assert CONFIRM.search(message["text"]) and NEVER.search(message["text"])
    assert "owner@example.com" not in message["text"]


def test_confirming_turns_on_the_weekly_email_once(api, owner, mail_dir):
    team = create_team(api, owner)
    invite(api, owner, team["id"], "sam@example.com")
    token = CONFIRM.search(sent(mail_dir, "sam@example.com")[0]["text"]).group(1)

    confirmed = api.post("/v1/teams/invitations/confirm", json={"token": token})
    reused = api.post("/v1/teams/invitations/confirm", json={"token": token})

    assert confirmed.json() == {
        "team": {"name": "Riverside Dental"},
        "weekly_email": True,
        "member": False,
    }
    assert reused.status_code == 400
    recipients = api.get(f"/v1/teams/{team['id']}", headers=owner.headers()).json()["recipients"]
    assert [r["status"] for r in recipients] == ["confirmed"]


def test_a_confirmation_link_stops_after_14_days(api, owner, mail_dir, clock):
    team = create_team(api, owner)
    invite(api, owner, team["id"], "sam@example.com")
    token = CONFIRM.search(sent(mail_dir, "sam@example.com")[0]["text"]).group(1)
    clock.advance(days=14, seconds=1)

    assert api.post("/v1/teams/invitations/confirm", json={"token": token}).status_code == 400


def test_signed_in_with_another_address_confirms_the_email_only(api, owner, mail_dir):
    team = create_team(api, owner)
    invite(api, owner, team["id"], "sam@example.com")
    token = CONFIRM.search(sent(mail_dir, "sam@example.com")[0]["text"]).group(1)
    other = sign_in(api, mail_dir, "other@example.com")

    answer = api.post(
        "/v1/teams/invitations/confirm", json={"token": token}, headers=other.headers()
    )

    assert answer.json()["member"] is False
    assert api.get(f"/v1/teams/{team['id']}", headers=other.headers()).status_code == 404


def test_an_address_gets_at_most_three_invitations_a_month(api, owner, mail_dir):
    ids = [create_team(api, owner, f"Team {n}")["id"] for n in range(4)]

    answers = [invite(api, owner, i, "sam@example.com").status_code for i in ids]

    assert answers == [201, 201, 201, 429]
    assert len(sent(mail_dir, "sam@example.com")) == 3


def test_a_team_invites_at_most_20_addresses_a_day(api, owner, mail_dir):
    team = create_team(api, owner)

    answers = [invite(api, owner, team["id"], f"p{n}@example.com").status_code for n in range(21)]

    assert answers == [201] * 20 + [429]


def test_removing_addresses_does_not_reset_the_daily_limit(api, owner, mail_dir):
    team = create_team(api, owner)
    for n in range(20):
        added = invite(api, owner, team["id"], f"p{n}@example.com").json()
        api.delete(f"/v1/teams/{team['id']}/recipients/{added['id']}", headers=owner.headers())

    assert invite(api, owner, team["id"], "late@example.com").status_code == 429


def test_a_typed_tool_name_cannot_carry_a_link(api, owner):
    team = create_team(api, owner)
    base = f"/v1/teams/{team['id']}/tools"

    single = api.post(base, json={"name": "see evil.example"}, headers=owner.headers())
    imported = api.post(
        f"{base}/import",
        json={"names": ["https://evil.example", "Acme Payroll", "Visit evil.рф"]},
        headers=owner.headers(),
    )

    assert single.status_code == 422
    assert single.json()["detail"] == "Type the tool's name, without a web address."
    names = [t["name"] for t in imported.json()["tools"]]
    assert "Acme Payroll" in names and not any("evil" in n for n in names)


def test_this_wasnt_me_blocks_every_future_invitation_silently(api, owner, mail_dir):
    first = create_team(api, owner, "First Team")
    second = create_team(api, owner, "Second Team")
    invite(api, owner, first["id"], "sam@example.com")
    token = NEVER.search(sent(mail_dir, "sam@example.com")[0]["text"]).group(1)

    blocked = api.post("/v1/email/never", json={"token": token})
    again = invite(api, owner, second["id"], "sam@example.com")
    forged = api.post("/v1/email/never", json={"token": token + "x"})

    assert blocked.json() == {"blocked": True}
    assert again.status_code == 201 and again.json()["status"] == "pending"
    assert len(sent(mail_dir, "sam@example.com")) == 1
    assert forged.status_code == 400
    first_now = api.get(f"/v1/teams/{first['id']}", headers=owner.headers()).json()
    assert first_now["recipients"] == []


def test_a_pending_address_gets_no_weekly_email_until_confirmed(api, owner, mail_dir, store, clock):
    team = create_team(api, owner)
    api.post(f"/v1/teams/{team['id']}/tools", json={"key": "okta"}, headers=owner.headers())
    invite(api, owner, team["id"], "pending@example.com")
    invite(api, owner, team["id"], "yes@example.com")
    token = CONFIRM.search(sent(mail_dir, "yes@example.com")[0]["text"]).group(1)
    api.post("/v1/teams/invitations/confirm", json={"token": token})
    incident(
        store,
        "Okta breach",
        organization="Okta",
        organization_key="okta",
        first_seen=clock() + timedelta(hours=1),
    )
    monday = clock() + timedelta(days=6, hours=1)  # Monday 7 December, 10:00

    settings = config.load()
    teams.queue_digests(store, settings, monday)
    outbox.send_due(store, mail.FileSink(mail_dir), monday)

    assert len(sent(mail_dir, "pending@example.com")) == 1  # the confirmation only
    weekly = sent(mail_dir, "yes@example.com")[-1]
    assert weekly["subject"] == "Riverside Dental: 1 incident involving your tools this week"
    token = UNSUBSCRIBE.search(weekly["text"]).group(1)
    stopped = api.post("/v1/email/unsubscribe", json={"token": token})
    assert stopped.json() == {"stopped": "team_digest", "team": "Riverside Dental"}


# --- the admin summary --------------------------------------------------------------------------


def test_the_summary_counts_incidents_by_tool_and_verdict(api, owner, store, clock):
    team = create_team(api, owner)
    for key in ("okta", "github"):
        api.post(f"/v1/teams/{team['id']}/tools", json={"key": key}, headers=owner.headers())
    day = clock() - timedelta(days=1)
    a = incident(store, "Okta breach", organization="Okta", organization_key="okta", first_seen=day)
    b = incident(
        store,
        "GitHub breach",
        organization="GitHub",
        organization_key="github",
        first_seen=day - timedelta(days=1),
    )
    incident(
        store,
        "Okta old",
        organization="Okta",
        organization_key="okta",
        first_seen=clock() - timedelta(days=40),
    )
    incident(
        store,
        "Okta gang listing",
        organization="Okta",
        organization_key="okta",
        first_seen=day,
        sources=("ransomware-live",),
    )
    set_verdict(store, a, "act_now")

    summary = api.get(f"/v1/teams/{team['id']}/summary?days=30", headers=owner.headers())
    week = api.get(f"/v1/teams/{team['id']}/summary?days=7", headers=owner.headers())
    bad = api.get(f"/v1/teams/{team['id']}/summary?days=365", headers=owner.headers())

    body = summary.json()
    assert body["total"] == 2 and body["period"]["days"] == 30
    assert body["by_verdict"] == {
        "act_now": 1,
        "worth_checking": 0,
        "not_enough_known": 0,
        "no_action": 0,
        "none": 1,
    }
    assert [(t["name"], t["total"]) for t in body["by_tool"]] == [("Okta", 1), ("GitHub", 1)]
    assert [(i["id"], i["verdict"], i["tools"]) for i in body["incidents"]] == [
        (a, "act_now", ["Okta"]),
        (b, None, ["GitHub"]),
    ]
    assert body["incidents"][0]["url"] == f"{SITE}/events/{a}"
    assert week.json()["total"] == 2 and bad.status_code == 422


# --- export and deletion ------------------------------------------------------------------------


def fresh(api, mail_dir, address):
    return sign_in(api, mail_dir, address, Browser(binding=new_binding()))


def test_export_includes_email_and_teams_without_secrets(api, owner, mail_dir):
    team = create_team(api, owner)
    api.post(f"/v1/teams/{team['id']}/tools", json={"key": "okta"}, headers=owner.headers())
    api.post(
        f"/v1/teams/{team['id']}/channels",
        json={"kind": "slack", "url": SLACK},
        headers=owner.headers(),
    )
    invite(api, owner, team["id"], "sam@example.com")
    api.put("/v1/account/email", json={"digest": True}, headers=owner.headers())

    exported = api.get("/v1/account/export", headers=owner.headers())

    body = exported.json()
    assert body["email"] == {"alerts": False, "digest": True, "alerts_sent": []}
    [t] = body["teams"]
    assert (t["name"], t["role"], t["tools"], t["channels"], t["recipients"]) == (
        "Riverside Dental",
        "owner",
        ["Okta"],
        1,
        1,
    )
    assert SECRET_PART not in exported.text and "sam@example.com" not in exported.text


def test_deleting_the_only_owner_passes_the_team_to_the_earliest_member(
    api, owner, mail_dir, clock
):
    team = create_team(api, owner)
    first = join(api, owner, mail_dir, team["id"], "first@example.com")
    clock.advance(minutes=1)
    join(api, owner, mail_dir, team["id"], "second@example.com")
    owner = fresh(api, mail_dir, "owner@example.com")

    assert api.delete("/v1/account", headers=owner.headers()).status_code == 204

    seen = api.get(f"/v1/teams/{team['id']}", headers=first.headers()).json()
    assert seen["role"] == "owner"
    assert [m["role"] for m in seen["members"]] == ["owner", "member"]
    assert "owner@example.com" not in json.dumps(seen)


def test_deleting_the_only_member_deletes_the_team(api, owner, mail_dir, store):
    team = create_team(api, owner)
    invite(api, owner, team["id"], "owner@example.com")  # their own address, pending
    owner = fresh(api, mail_dir, "owner@example.com")

    assert api.delete("/v1/account", headers=owner.headers()).status_code == 204

    assert store.execute("select count(*) from teams").fetchone() == (0,)
    assert store.execute(
        "select count(*) from team_recipients where email = 'owner@example.com'"
    ).fetchone() == (0,)
