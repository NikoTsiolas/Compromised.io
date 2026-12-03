"""Teams (workplaces), docs/api-email-and-teams.md section 2: a name, a shared list of tools,
members (owner or member), chat channels and colleagues' weekly email, plus the admin summary
and the worker's delivery. The HTTP routes are in ``compromised.team_api``.

Nothing here records which member did or read what: no inviter is stored, no reads, nothing per
member but the role and the date they joined.

Ransomware.live's data is for personal, non-commercial use only; a team is a workplace, so every
team view and delivery leaves out incidents known only from a source in TEAM_EXCLUDED_SOURCES.
"""

import hashlib
import logging
import re
import secrets
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta

import psycopg

from compromised import (
    accounts,
    alerts,
    config,
    email_texts,
    involvement,
    links,
    matching,
    outbox,
    verdicts,
    webhooks,
)

log = logging.getLogger("compromised.teams")

MAX_TEAMS_PER_ACCOUNT = 10
MAX_TOOLS = 200
MAX_CHANNELS = 3
INVITES_PER_TEAM_PER_DAY = 20
CONFIRMATIONS_PER_ADDRESS = 3  # in INVITE_MEMORY, from all teams together
INVITE_MEMORY = timedelta(days=30)
CONFIRM_FOR = timedelta(days=14)
POSTS_PER_TEAM_PER_HOUR = 20
FAILURES_BEFORE_DISABLE = 5
POST_WINDOW = timedelta(days=7)  # incidents first seen this recently are posted
POST_STALE = timedelta(days=2)  # a post still waiting after this is dropped
SUMMARY_DAYS = (7, 30, 90)
SUMMARY_LIST = 50

_NAME_CHARS = set(" &'-.,()")
# Anything a mail app might turn into a link: a scheme, "www", an address, or a dot between two
# non-spaces (example.com, evil.рф, 203.0.113.5). "St. Mary's" and "Acme Inc." stay allowed.
_LOOKS_LIKE_ADDRESS = re.compile(r"(?i)(://|www|@|\S\.\S)")


def looks_like_address(text: str) -> bool:
    return bool(_LOOKS_LIKE_ADDRESS.search(text))


class NotFound(Exception):
    """No such team, or not one this account belongs to: answered the same."""


class OwnersOnly(Exception):
    pass


class LastOwner(Exception):
    pass


class LimitReached(Exception):
    def __init__(self, message: str):
        super().__init__(message)
        self.message = message


class InvalidName(ValueError):
    pass


class InvalidToken(Exception):
    pass


# --- names --------------------------------------------------------------------------------------


def clean_name(raw: object, *, limit: int = 60, extra: str = "") -> str:
    """A team name. It appears in emails to people who agreed to nothing yet, so it may not
    carry a link or an address."""
    if not isinstance(raw, str):
        raise InvalidName
    name = " ".join(raw.split())
    if not 1 <= len(name) <= limit:
        raise InvalidName
    if not all(c.isalnum() or c in _NAME_CHARS or c in extra for c in name):
        raise InvalidName
    if _LOOKS_LIKE_ADDRESS.search(name):
        raise InvalidName
    return name


def clean_channel_name(raw: object, *, limit: int = 60) -> str:
    """A chat channel's name as the owner knows it, such as "#it-alerts". Same rules as a team
    name, plus "_" and one leading "#", kept as typed ("# it-alerts" is stored "#it-alerts")."""
    if not isinstance(raw, str):
        raise InvalidName
    text = raw.strip()
    if not text.startswith("#"):
        return clean_name(text, limit=limit, extra="_")
    return "#" + clean_name(text[1:], limit=limit - 1, extra="_")


# --- membership ---------------------------------------------------------------------------------


@dataclass(frozen=True)
class Membership:
    team_id: uuid.UUID
    member_id: uuid.UUID
    role: str

    @property
    def owner(self) -> bool:
        return self.role == "owner"


def membership(conn, account_id: int, team_id: uuid.UUID, *, owner: bool = False) -> Membership:
    row = conn.execute(
        "select id, role from team_members where team_id = %s and account_id = %s",
        (team_id, account_id),
    ).fetchone()
    if row is None:
        raise NotFound
    found = Membership(team_id, row[0], row[1])
    if owner and not found.owner:
        raise OwnersOnly
    return found


def create(conn: psycopg.Connection, account_id: int, name: str, now: datetime) -> uuid.UUID:
    with conn.transaction():
        conn.execute("select 1 from accounts where id = %s for update", (account_id,))
        (count,) = conn.execute(
            "select count(*) from team_members where account_id = %s", (account_id,)
        ).fetchone()
        if count >= MAX_TEAMS_PER_ACCOUNT:
            raise LimitReached(f"You can be in up to {MAX_TEAMS_PER_ACCOUNT} teams.")
        (team_id,) = conn.execute(
            "insert into teams (name, created_at) values (%s, %s) returning id", (name, now)
        ).fetchone()
        conn.execute(
            "insert into team_members (team_id, account_id, role, joined_at)"
            " values (%s, %s, 'owner', %s)",
            (team_id, account_id, now),
        )
    return team_id


def list_for(conn: psycopg.Connection, account_id: int) -> list[dict]:
    rows = conn.execute(
        "select t.id, t.name, m.role, t.created_at,"
        " (select count(*) from team_members x where x.team_id = t.id),"
        " (select count(*) from team_tools x where x.team_id = t.id)"
        " from team_members m join teams t on t.id = m.team_id where m.account_id = %s"
        " order by t.created_at, t.id",
        (account_id,),
    ).fetchall()
    return [
        {"id": i, "name": n, "role": r, "created_at": c, "members": m, "tools": tl}
        for i, n, r, c, m, tl in rows
    ]


def detail(
    conn: psycopg.Connection, settings: config.Settings, account_id: int, team_id: uuid.UUID
) -> dict:
    me = membership(conn, account_id, team_id)
    name, created = conn.execute(
        "select name, created_at from teams where id = %s", (team_id,)
    ).fetchone()
    members = [
        {
            "id": mid,
            "role": role,
            "joined_at": joined,
            "you": aid == account_id,
            **({"email": email} if me.owner else {}),
        }
        for mid, role, joined, aid, email in conn.execute(
            "select m.id, m.role, m.joined_at, m.account_id, a.email from team_members m"
            " join accounts a on a.id = m.account_id where m.team_id = %s"
            " order by m.joined_at, m.id",
            (team_id,),
        )
    ]
    return {
        "id": team_id,
        "name": name,
        "role": me.role,
        "created_at": created,
        "members": members,
        "tools": [tool_out(t) for t in list_tools(conn, team_id)],
        "tool_limit": MAX_TOOLS,
        "channels": list_channels(conn, team_id) if me.owner else [],
        "recipients": list_recipients(conn, team_id) if me.owner else [],
        "delivery": {
            "chat_levels": list(settings.alert_levels),
            "excluded_sources": sorted(settings.team_excluded_sources),
        },
    }


def rename(conn, account_id: int, team_id: uuid.UUID, name: str) -> None:
    membership(conn, account_id, team_id, owner=True)
    conn.execute("update teams set name = %s where id = %s", (name, team_id))


def delete(conn, account_id: int, team_id: uuid.UUID) -> None:
    membership(conn, account_id, team_id, owner=True)
    conn.execute("delete from teams where id = %s", (team_id,))


def _owners(conn, team_id) -> int:
    (n,) = conn.execute(
        "select count(*) from team_members where team_id = %s and role = 'owner'", (team_id,)
    ).fetchone()
    return n


def set_role(conn, account_id: int, team_id, member_id, role: str) -> dict:
    with conn.transaction():
        conn.execute("select 1 from teams where id = %s for update", (team_id,))
        membership(conn, account_id, team_id, owner=True)
        row = conn.execute(
            "select role from team_members where id = %s and team_id = %s", (member_id, team_id)
        ).fetchone()
        if row is None:
            raise NotFound
        if row[0] == "owner" and role != "owner" and _owners(conn, team_id) <= 1:
            raise LastOwner
        conn.execute("update team_members set role = %s where id = %s", (role, member_id))
        mid, r, joined = conn.execute(
            "select id, role, joined_at from team_members where id = %s", (member_id,)
        ).fetchone()
    return {"id": mid, "role": r, "joined_at": joined}


def remove_member(conn, account_id: int, team_id, member_id) -> None:
    with conn.transaction():
        conn.execute("select 1 from teams where id = %s for update", (team_id,))
        me = membership(conn, account_id, team_id)
        if me.member_id != member_id and not me.owner:
            raise OwnersOnly
        row = conn.execute(
            "select role from team_members where id = %s and team_id = %s", (member_id, team_id)
        ).fetchone()
        if row is None:
            raise NotFound
        if row[0] == "owner" and _owners(conn, team_id) <= 1:
            raise LastOwner
        conn.execute("delete from team_members where id = %s", (member_id,))


# --- tools --------------------------------------------------------------------------------------


@dataclass(frozen=True)
class Tool:
    id: uuid.UUID
    key: str | None
    name: str
    logo_key: str | None

    @property
    def interest(self) -> matching.Interest:
        if self.key:
            return matching.interest_in(key=self.key)
        return matching.interest_in(name=self.name)


def tool_out(t: Tool) -> dict:
    return {"id": t.id, "key": t.key, "name": t.name, "logo_key": t.logo_key}


def list_tools(conn, team_id) -> list[Tool]:
    rows = conn.execute(
        "select id, catalog_key, name from team_tools where team_id = %s order by added_order",
        (team_id,),
    ).fetchall()
    out = []
    for tool_id, key, name in rows:
        service = accounts._service((tool_id, key, name))
        out.append(Tool(tool_id, service.key, service.name, service.logo_key))
    return out


def add_tools(
    conn, account_id: int, team_id, wanted: list[tuple[str | None, str]], now, *, all_or_nothing
) -> tuple[list[Tool], int]:
    with conn.transaction():
        conn.execute("select 1 from teams where id = %s for update", (team_id,))
        membership(conn, account_id, team_id, owner=True)
        (count,) = conn.execute(
            "select count(*) from team_tools where team_id = %s", (team_id,)
        ).fetchone()
        out: list[Tool] = []
        skipped = 0
        for key, name in wanted:
            if key:
                row = conn.execute(
                    "select id from team_tools where team_id = %s and catalog_key = %s",
                    (team_id, key),
                ).fetchone()
            else:
                row = conn.execute(
                    "select id from team_tools where team_id = %s and lower(name) = lower(%s)",
                    (team_id, name),
                ).fetchone()
            if row is None:
                if count >= MAX_TOOLS:
                    if all_or_nothing:
                        raise LimitReached(
                            f"A team can keep up to {MAX_TOOLS} tools. Remove one first."
                        )
                    skipped += 1
                    continue
                row = conn.execute(
                    "insert into team_tools (team_id, catalog_key, name, created_at)"
                    " values (%s, %s, %s, %s) returning id",
                    (team_id, key, None if key else name, now),
                ).fetchone()
                count += 1
            service = accounts._service((row[0], key, None if key else name))
            out.append(Tool(row[0], service.key, service.name, service.logo_key))
    return out, skipped


def remove_tool(conn, account_id: int, team_id, tool_id) -> bool:
    membership(conn, account_id, team_id, owner=True)
    return (
        conn.execute(
            "delete from team_tools where id = %s and team_id = %s returning id", (tool_id, team_id)
        ).fetchone()
        is not None
    )


# --- chat channels ------------------------------------------------------------------------------

_CHANNEL_COLUMNS = (
    "id, kind, label, url_hint, status, last_posted_at, failures, disabled_reason, created_at"
)


def _channel_out(row) -> dict:
    cid, kind, label, url_hint, status, last, failures, reason, _created = row
    return {
        "id": cid,
        "kind": kind,
        "label": label,
        "url_hint": url_hint,
        "status": status,
        "last_posted_at": last,
        "failures": failures,
        "disabled_reason": reason,
    }


def list_channels(conn, team_id) -> list[dict]:
    rows = conn.execute(
        f"select {_CHANNEL_COLUMNS} from team_channels where team_id = %s order by created_at, id",
        (team_id,),
    ).fetchall()
    return [_channel_out(r) for r in rows]


def channel(conn, team_id, channel_id) -> dict:
    row = conn.execute(
        f"select {_CHANNEL_COLUMNS} from team_channels where id = %s and team_id = %s",
        (channel_id, team_id),
    ).fetchone()
    if row is None:
        raise NotFound
    return _channel_out(row)


def add_channel(
    conn, vault: webhooks.Vault, account_id: int, team_id, kind: str, url: str, label, now
) -> dict:
    """``url`` must already have passed ``webhooks.check_url``."""
    with conn.transaction():
        conn.execute("select 1 from teams where id = %s for update", (team_id,))
        membership(conn, account_id, team_id, owner=True)
        (count,) = conn.execute(
            "select count(*) from team_channels where team_id = %s", (team_id,)
        ).fetchone()
        if count >= MAX_CHANNELS:
            raise LimitReached(f"A team can post to up to {MAX_CHANNELS} channels.")
        label = label or ("Slack channel" if kind == "slack" else "Teams channel")
        (cid,) = conn.execute(
            "insert into team_channels (team_id, kind, label, url_encrypted, url_hint, created_at)"
            " values (%s, %s, %s, %s, %s, %s) returning id",
            (team_id, kind, label, vault.seal(url), webhooks.hint(url), now),
        ).fetchone()
    return channel(conn, team_id, cid)


def remove_channel(conn, account_id: int, team_id, channel_id) -> bool:
    membership(conn, account_id, team_id, owner=True)
    return (
        conn.execute(
            "delete from team_channels where id = %s and team_id = %s returning id",
            (channel_id, team_id),
        ).fetchone()
        is not None
    )


def enable_channel(conn, account_id: int, team_id, channel_id) -> dict:
    membership(conn, account_id, team_id, owner=True)
    row = conn.execute(
        "update team_channels set status = 'active', failures = 0, disabled_reason = null"
        " where id = %s and team_id = %s returning id",
        (channel_id, team_id),
    ).fetchone()
    if row is None:
        raise NotFound
    return channel(conn, team_id, channel_id)


def channel_target(conn, vault: webhooks.Vault, channel_id) -> tuple[str, str] | None:
    """(kind, url) of a channel, decrypted, for posting only."""
    row = conn.execute(
        "select kind, url_encrypted from team_channels where id = %s", (channel_id,)
    ).fetchone()
    if row is None:
        return None
    url = vault.open(row[1])
    return (row[0], url) if url else None


def team_name(conn, team_id) -> str:
    row = conn.execute("select name from teams where id = %s", (team_id,)).fetchone()
    if row is None:
        raise NotFound
    return row[0]


def test_message(settings: config.Settings, kind: str, team: str) -> dict:
    return webhooks.message(
        kind,
        title="Test from Compromised",
        headline=f"This channel will get incidents that name {team}'s tools.",
        line="",
        url=settings.site_url or "",
        link_text="Open Compromised",
    )


def record_outcome(conn, channel_id, outcome: webhooks.Outcome, now) -> None:
    """Count a post's outcome against its channel, disabling it when it keeps failing."""
    if outcome.ok:
        conn.execute(
            "update team_channels set failures = 0, last_posted_at = %s where id = %s",
            (now, channel_id),
        )
        return
    if outcome.permanent:
        conn.execute(
            "update team_channels set status = 'disabled', disabled_reason = %s,"
            " failures = failures + 1 where id = %s",
            (outcome.reason, channel_id),
        )
        return
    conn.execute(
        "update team_channels set failures = failures + 1,"
        " status = case when failures + 1 >= %s then 'disabled' else status end,"
        " disabled_reason = case when failures + 1 >= %s then %s else disabled_reason end"
        " where id = %s",
        (
            FAILURES_BEFORE_DISABLE,
            FAILURES_BEFORE_DISABLE,
            f"Posting failed {FAILURES_BEFORE_DISABLE} times in a row.",
            channel_id,
        ),
    )


# --- colleagues' weekly email -------------------------------------------------------------------


def _recipient_out(row) -> dict:
    rid, email, status, invited, confirmed = row
    return {
        "id": rid,
        "email": email,
        "status": status,
        "invited_at": invited,
        "confirmed_at": confirmed,
    }


def list_recipients(conn, team_id) -> list[dict]:
    rows = conn.execute(
        "select id, email, status, invited_at, confirmed_at from team_recipients"
        " where team_id = %s order by invited_at, id",
        (team_id,),
    ).fetchall()
    return [_recipient_out(r) for r in rows]


def invite(
    conn, settings: config.Settings, account_id: int, team_id, email: str, now: datetime
) -> dict:
    """Add a colleague's (normalised) address as pending and queue its one confirmation email.
    An address already on the team gets nothing again; a blocked address is added as usual and
    gets nothing, so the block is not revealed."""
    key = settings.link_signing_key
    address_hash = links.address_hash(key, email)
    with conn.transaction():
        conn.execute("select 1 from teams where id = %s for update", (team_id,))
        membership(conn, account_id, team_id, owner=True)
        existing = conn.execute(
            "select id, email, status, invited_at, confirmed_at from team_recipients"
            " where team_id = %s and email = %s",
            (team_id, email),
        ).fetchone()
        if existing:
            return _recipient_out(existing)
        (today,) = conn.execute(
            "select count(*) from team_invitation_log where team_id = %s and invited_at > %s",
            (team_id, now - timedelta(days=1)),
        ).fetchone()
        if today >= INVITES_PER_TEAM_PER_DAY:
            raise LimitReached("Too many invitations. Try again tomorrow.")
        # One invitation at a time per address, across teams, so the count below holds.
        conn.execute("select pg_advisory_xact_lock(hashtextextended(%s, 0))", (address_hash,))
        blocked = conn.execute(
            "select 1 from mail_blocklist where email_hash = %s", (address_hash,)
        ).fetchone()
        (recent,) = conn.execute(
            "select count(*) from invitation_sends where email_hash = %s and sent_at > %s",
            (address_hash, now - INVITE_MEMORY),
        ).fetchone()
        if not blocked and recent >= CONFIRMATIONS_PER_ADDRESS:
            raise LimitReached("Too many invitations. Try again tomorrow.")
        conn.execute(
            "insert into team_invitation_log (team_id, invited_at) values (%s, %s)",
            (team_id, now),
        )
        token = secrets.token_urlsafe(32)
        row = conn.execute(
            "insert into team_recipients (team_id, email, email_hash, status, token_hash,"
            " token_expires_at, invited_at) values (%s, %s, %s, 'pending', %s, %s, %s)"
            " returning id, email, status, invited_at, confirmed_at",
            (team_id, email, address_hash, _sha(token), now + CONFIRM_FOR, now),
        ).fetchone()
        if not blocked and settings.site_url:
            conn.execute(
                "insert into invitation_sends (email_hash, sent_at) values (%s, %s)",
                (address_hash, now),
            )
            team = team_name(conn, team_id)
            never = links.sign(key, f"n:{address_hash}")
            outbox.queue(
                conn,
                dedupe_key=f"invite:{row[0]}",
                kind="team_invite",
                to=email,
                email=email_texts.team_invitation(
                    settings.site_url,
                    team,
                    confirm_url=f"{settings.site_url}/teams/confirm#token={token}",
                    never_url=f"{settings.site_url}/email/never#token={never}",
                ),
                now=now,
                recipient_id=row[0],
            )
    return _recipient_out(row)


def remove_recipient(conn, account_id: int, team_id, recipient_id) -> bool:
    membership(conn, account_id, team_id, owner=True)
    return (
        conn.execute(
            "delete from team_recipients where id = %s and team_id = %s returning id",
            (recipient_id, team_id),
        ).fetchone()
        is not None
    )


def _sha(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def confirm(conn, token: object, now: datetime, session: accounts.Session | None) -> dict:
    """Use a confirmation token: the address gets the team's weekly email; a signed-in reader
    whose account has that address also joins the team as a member."""
    if not isinstance(token, str) or not 20 <= len(token) <= accounts.MAX_TOKEN_LENGTH:
        raise InvalidToken
    with conn.transaction():
        row = conn.execute(
            "select r.id, r.team_id, r.email, t.name from team_recipients r"
            " join teams t on t.id = r.team_id where r.token_hash = %s and r.status = 'pending'"
            " and r.token_expires_at > %s for update of r",
            (_sha(token), now),
        ).fetchone()
        if row is None:
            raise InvalidToken
        recipient_id, team_id, email, name = row
        conn.execute(
            "update team_recipients set status = 'confirmed', confirmed_at = %s,"
            " token_hash = null, token_expires_at = null where id = %s",
            (now, recipient_id),
        )
        member = False
        if session is not None and session.email == email:
            conn.execute(
                "insert into team_members (team_id, account_id, role, joined_at)"
                " values (%s, %s, 'member', %s) on conflict (team_id, account_id) do nothing",
                (team_id, session.account_id, now),
            )
            member = True
    return {"team": {"name": name}, "weekly_email": True, "member": member}


def never(conn, key: str, token: object, now: datetime) -> bool:
    """The "this wasn't me" link: block the address from every future invitation and remove it
    from every team. Keeps only the keyed hash."""
    payload = links.verify(key, token)
    if payload is None or not payload.startswith("n:"):
        return False
    address_hash = payload[2:]
    if not re.fullmatch(r"[0-9a-f]{64}", address_hash):
        return False
    with conn.transaction():
        conn.execute(
            "insert into mail_blocklist (email_hash, created_at) values (%s, %s)"
            " on conflict do nothing",
            (address_hash, now),
        )
        conn.execute("delete from team_recipients where email_hash = %s", (address_hash,))
    return True


# --- what involves a team -----------------------------------------------------------------------


def team_incidents(
    conn, settings: config.Settings, team_id, where: str, params: list
) -> list[email_texts.Incident]:
    tools = list_tools(conn, team_id)
    excluded, excluded_params = involvement.only_from(settings.team_excluded_sources)
    return alerts.incidents_for(
        conn,
        [(str(t.id), t.interest) for t in tools],
        {str(t.id): t.name for t in tools},
        f"({where}) and {excluded}",
        [*params, *excluded_params],
    )


def summary(
    conn, settings: config.Settings, account_id: int, team_id, days: int, now: datetime
) -> dict:
    membership(conn, account_id, team_id, owner=True)
    start = now - timedelta(days=days)
    tools = list_tools(conn, team_id)
    excluded, excluded_params = involvement.only_from(settings.team_excluded_sources)
    found = involvement.involved(
        conn,
        [(str(t.id), t.interest) for t in tools],
        f"e.published_at >= %s and e.published_at <= %s and {excluded}",
        [start, now, *excluded_params],
    )
    levels = verdicts.levels(conn, list(found))
    keys = [level or "none" for level in verdicts.ORDER]

    def empty() -> dict:
        return dict.fromkeys(keys, 0)

    by_verdict = empty()
    by_tool: dict[str, dict] = {}
    names = {str(t.id): t for t in tools}
    for event_id, labels in found.items():
        level = levels[event_id] or "none"
        by_verdict[level] += 1
        for label in labels:
            entry = by_tool.setdefault(
                label,
                {
                    "tool_id": names[label].id,
                    "name": names[label].name,
                    "total": 0,
                    "by_verdict": empty(),
                },
            )
            entry["total"] += 1
            entry["by_verdict"][level] += 1
    rows = conn.execute(
        "select id, title, published_at from events where id = any(%s)"
        " order by published_at desc, id desc limit %s",
        (list(found), SUMMARY_LIST),
    ).fetchall()
    order = {str(t.id): n for n, t in enumerate(tools)}
    return {
        "team": {"id": team_id, "name": team_name(conn, team_id)},
        "period": {"from": start, "to": now, "days": days},
        "total": len(found),
        "by_verdict": by_verdict,
        "by_tool": sorted(by_tool.values(), key=lambda e: (-e["total"], order[str(e["tool_id"])])),
        "incidents": [
            {
                "id": i,
                "headline": title,
                "published_at": published,
                "verdict": levels[i],
                "tools": [names[label].name for label in found[i]],
                "url": email_texts.event_url(settings.site_url or "", i),
            }
            for i, title, published in rows
        ],
    }


# --- the worker ---------------------------------------------------------------------------------


def queue_posts(conn, settings: config.Settings, now: datetime) -> int:
    """Queue a post to each active channel for each incident naming one of its team's tools whose
    verdict is in ALERT_LEVELS and more urgent than any post already queued for it."""
    if not settings.alert_levels:
        return 0
    queued = 0
    channels = conn.execute(
        "select id, team_id, created_at from team_channels where status = 'active'"
        " order by team_id, id"
    ).fetchall()
    excluded, excluded_params = involvement.only_from(settings.team_excluded_sources)
    found_by_team: dict = {}
    for channel_id, team_id, created in channels:
        start = max(created, now - POST_WINDOW)
        key = (team_id, start)
        if key not in found_by_team:
            tools = list_tools(conn, team_id)
            found = involvement.involved(
                conn,
                [(str(t.id), t.interest) for t in tools],
                f"e.first_seen_at >= %s and {excluded}",
                [start, *excluded_params],
            )
            found_by_team[key] = (found, verdicts.levels(conn, list(found)))
        found, levels = found_by_team[key]
        for event_id in sorted(found):
            level = levels[event_id]
            if level not in settings.alert_levels:
                continue
            with conn.transaction():
                sent = [
                    r[0]
                    for r in conn.execute(
                        "select level from team_posts where channel_id = %s and event_id = %s",
                        (channel_id, event_id),
                    )
                ]
                if any(verdicts.RANK.get(s, -1) >= verdicts.RANK[level] for s in sent):
                    continue
                conn.execute(
                    "insert into team_posts (channel_id, event_id, level, next_attempt_at,"
                    " queued_at) values (%s, %s, %s, %s, %s) on conflict do nothing",
                    (channel_id, event_id, level, now, now),
                )
                queued += 1
    return queued


async def send_posts(
    conn,
    settings: config.Settings,
    vault: webhooks.Vault,
    now: datetime,
    *,
    resolver: webhooks.Resolver = webhooks.system_resolver,
    transport=None,
) -> dict[str, int]:
    counts = {"sent": 0, "failed": 0, "waiting": 0}
    conn.execute(
        "update team_posts set status = 'failed' where status = 'pending' and queued_at < %s",
        (now - POST_STALE,),
    )
    rows = conn.execute(
        "select p.channel_id, p.event_id, p.level, p.attempts, c.team_id, e.title"
        " from team_posts p join team_channels c on c.id = p.channel_id"
        " join events e on e.id = p.event_id"
        " where p.status = 'pending' and p.next_attempt_at <= %s and c.status = 'active'"
        " order by p.queued_at, p.event_id limit 100",
        (now,),
    ).fetchall()
    for channel_id, event_id, level, attempts, team_id, headline in rows:
        (recent,) = conn.execute(
            "select count(*) from team_posts p join team_channels c on c.id = p.channel_id"
            " where c.team_id = %s and p.posted_at > %s",
            (team_id, now - timedelta(hours=1)),
        ).fetchone()
        if recent >= POSTS_PER_TEAM_PER_HOUR:
            counts["waiting"] += 1
            continue
        (status,) = conn.execute(
            "select status from team_channels where id = %s", (channel_id,)
        ).fetchone()
        if status != "active":
            continue
        target = channel_target(conn, vault, channel_id)
        if target is None:
            continue
        kind, url = target
        tools = list_tools(conn, team_id)
        named = involvement.involved(
            conn, [(t.name, t.interest) for t in tools], "e.id = %s", [event_id]
        ).get(event_id, [])
        payload = webhooks.message(
            kind,
            title=verdicts.LABELS[level],
            headline=email_texts.one_line(headline, 300),
            line=("Your tool: " + ", ".join(named[:3])) if named else "",
            url=email_texts.event_url(settings.site_url or "", event_id),
            link_text="Open on Compromised",
        )
        outcome = await webhooks.post(
            url, payload, user_agent=settings.user_agent, resolver=resolver, transport=transport
        )
        record_outcome(conn, channel_id, outcome, now)
        if outcome.ok:
            conn.execute(
                "update team_posts set status = 'sent', posted_at = %s, attempts = attempts + 1"
                " where channel_id = %s and event_id = %s and level = %s",
                (now, channel_id, event_id, level),
            )
            counts["sent"] += 1
        else:
            attempts += 1
            conn.execute(
                "update team_posts set attempts = %s, next_attempt_at = %s,"
                " status = case when %s then 'failed' else 'pending' end"
                " where channel_id = %s and event_id = %s and level = %s",
                (
                    attempts,
                    now + outbox.backoff(attempts),
                    attempts >= FAILURES_BEFORE_DISABLE,
                    channel_id,
                    event_id,
                    level,
                ),
            )
            counts["failed"] += 1
            log.warning(
                "team post failed", extra={"channel": str(channel_id), "reason": outcome.reason}
            )
    if rows:
        log.info("team posts", extra=counts)
    return counts


def queue_digests(conn, settings: config.Settings, now: datetime) -> int:
    """Once a week, from Monday 08:00 UTC: each confirmed colleague of a team with at least one
    incident in the 7 days before gets the team's weekly email."""
    if not settings.site_url:
        return 0
    week = alerts.digest_due(conn, "team_digest", now)
    if week is None:
        return 0
    end = alerts.week_start(now)
    queued = 0
    teams = conn.execute(
        "select distinct t.id, t.name from teams t join team_recipients r on r.team_id = t.id"
        " where r.status = 'confirmed' order by t.id"
    ).fetchall()
    for team_id, name in teams:
        incidents = team_incidents(
            conn,
            settings,
            team_id,
            "e.first_seen_at >= %s and e.first_seen_at < %s",
            [end - timedelta(days=7), end],
        )
        if not incidents:
            continue
        for recipient_id, email in conn.execute(
            "select id, email from team_recipients where team_id = %s and status = 'confirmed'"
            " order by id",
            (team_id,),
        ).fetchall():
            url = alerts.unsubscribe_url(settings, f"u:team:{recipient_id}")
            queued += outbox.queue(
                conn,
                dedupe_key=f"team-digest:{recipient_id}:{week}",
                kind="team_digest",
                to=email,
                email=email_texts.team_digest(
                    settings.site_url, name, incidents, unsubscribe_url=url
                ),
                now=now,
                headers=alerts.unsubscribe_headers(url),
                recipient_id=recipient_id,
            )
    alerts.mark_done(conn, "team_digest", week, now)
    return queued


def forget_old_invitations(conn, now: datetime) -> None:
    conn.execute("delete from invitation_sends where sent_at < %s", (now - INVITE_MEMORY,))
    conn.execute("delete from team_invitation_log where invited_at < %s", (now - INVITE_MEMORY,))


# --- the account's side -------------------------------------------------------------------------


def export(conn, account_id: int) -> list[dict]:
    out = []
    for team_id, name, role, joined in conn.execute(
        "select t.id, t.name, m.role, m.joined_at from team_members m"
        " join teams t on t.id = m.team_id where m.account_id = %s order by m.joined_at",
        (account_id,),
    ).fetchall():
        (channels,) = conn.execute(
            "select count(*) from team_channels where team_id = %s", (team_id,)
        ).fetchone()
        (recipients,) = conn.execute(
            "select count(*) from team_recipients where team_id = %s", (team_id,)
        ).fetchone()
        out.append(
            {
                "id": team_id,
                "name": name,
                "role": role,
                "joined_at": joined,
                "tools": [t.name for t in list_tools(conn, team_id)],
                "channels": channels,
                "recipients": recipients,
            }
        )
    return out


def before_account_deleted(conn, account_id: int, email: str) -> None:
    """For each team this account owns alone, ownership passes to the member who joined
    earliest; a team left with no other member is deleted. The account's own address is also
    removed from every team's weekly email."""
    owned = conn.execute(
        "select team_id from team_members where account_id = %s and role = 'owner'",
        (account_id,),
    ).fetchall()
    for (team_id,) in owned:
        conn.execute("select 1 from teams where id = %s for update", (team_id,))
        other_owner = conn.execute(
            "select 1 from team_members where team_id = %s and role = 'owner' and account_id <> %s",
            (team_id, account_id),
        ).fetchone()
        if other_owner:
            continue
        heir = conn.execute(
            "select id from team_members where team_id = %s and account_id <> %s"
            " order by joined_at, id limit 1",
            (team_id, account_id),
        ).fetchone()
        if heir:
            conn.execute("update team_members set role = 'owner' where id = %s", (heir[0],))
        else:
            conn.execute("delete from teams where id = %s", (team_id,))
    conn.execute("delete from team_recipients where email = %s", (email,))
