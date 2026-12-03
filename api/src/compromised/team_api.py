"""HTTP routes for email preferences, unsubscribing and teams (docs/api-email-and-teams.md).
The rules are in ``compromised.alerts`` and ``compromised.teams``.

Same conventions as ``compromised.account_api``: only the web app's server may call
(WEB_SERVER_TOKEN), every answer is ``no-store``, bodies are parsed here so a refusal never
repeats what was sent, and nothing logs an address, a token, a team or tool name, or a webhook
URL (the access log records route templates only).
"""

import hmac
import json
import uuid
from collections import defaultdict, deque
from collections.abc import Callable
from datetime import datetime, timedelta
from typing import Annotated, Literal

from fastapi import Depends, FastAPI, HTTPException, Query, Request, Response
from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictStr, ValidationError
from starlette.concurrency import run_in_threadpool

from compromised import accounts, alerts, config, teams, webhooks
from compromised.account_api import (
    BAD_EMAIL,
    BAD_REQUEST,
    CSRF_HEADER,
    FORGED,
    NO_STORE,
    NOT_FOUND,
    SESSION_HEADER,
    SIGN_IN_FIRST,
    WEB_TOKEN_HEADER,
)

BAD_LINK = "This link is not valid."
BAD_NAME = "Use the company's name, without a web address."
BAD_TOOL = "Type the tool's name, without a web address."
BAD_CHANNEL = "Use the channel's name, without a web address."
BAD_WEBHOOK = "Paste the webhook address Slack or Microsoft Teams gave you."
OWNERS_ONLY = "Only the team's owners can do this."
LAST_OWNER = "A team needs at least one owner. Make someone else an owner first."
TOO_MANY_INVITES = "Too many invitations. Try again tomorrow."
TOO_MANY_TESTS = "Too many test posts. Try again in an hour."
CHANNELS_OFF = "Chat channels aren't switched on yet."
INVITES_PER_ACCOUNT_PER_DAY = 20
TESTS_PER_TEAM_PER_HOUR = 5

Name = Annotated[StrictStr, Field(max_length=200)]
ServiceName = Annotated[StrictStr, Field(min_length=1, max_length=accounts.MAX_SERVICE_NAME)]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class EmailPrefsIn(Strict):
    alerts: StrictBool | None = None
    digest: StrictBool | None = None


class TokenIn(Strict):
    token: Annotated[StrictStr, Field(max_length=1000)]


class TeamIn(Strict):
    name: Name


class RoleIn(Strict):
    role: Literal["owner", "member"]


class ToolIn(Strict):
    key: Annotated[StrictStr, Field(min_length=1, max_length=100)] | None = None
    name: ServiceName | None = None


class ToolsIn(Strict):
    names: list[ServiceName] = Field(min_length=1, max_length=accounts.MAX_IMPORT)


class ChannelIn(Strict):
    kind: Literal["slack", "teams"]
    url: Annotated[StrictStr, Field(max_length=webhooks.MAX_URL + 100)]
    label: Name | None = None


class RecipientIn(Strict):
    email: Annotated[StrictStr, Field(max_length=320)]


class Window:
    """Counts events per key over a sliding period, in memory (nothing is written down)."""

    def __init__(self, limit: int, period: timedelta):
        self.limit, self.period = limit, period
        self._seen: dict[object, deque[datetime]] = defaultdict(deque)

    def take(self, key: object, now: datetime) -> bool:
        seen = self._seen[key]
        while seen and seen[0] <= now - self.period:
            seen.popleft()
        if len(seen) >= self.limit:
            return False
        seen.append(now)
        return True


def _refuse(status: int, detail: str) -> HTTPException:
    return HTTPException(status_code=status, detail=detail, headers=NO_STORE)


async def _body(request: Request, model: type[BaseModel]):
    try:
        return model.model_validate(json.loads(await request.body()))
    except (ValueError, ValidationError):
        raise _refuse(422, BAD_REQUEST) from None


def no_store(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store"


def register(app: FastAPI, settings: config.Settings, now: Callable[[], datetime]) -> None:
    vault = webhooks.Vault(settings.webhook_encryption_keys)
    invites_by_account = Window(INVITES_PER_ACCOUNT_PER_DAY, timedelta(days=1))
    tests_by_team = Window(TESTS_PER_TEAM_PER_HOUR, timedelta(hours=1))

    def from_web_server(request: Request) -> None:
        expected = settings.web_server_token
        if not expected:
            return
        sent = request.headers.get(WEB_TOKEN_HEADER, "")
        if not (sent and hmac.compare_digest(sent.encode(), expected.encode())):
            raise _refuse(403, "Forbidden.")

    guarded = [Depends(no_store), Depends(from_web_server)]

    def route(method: str, path: str, **kwargs):
        return getattr(app, method)(path, dependencies=guarded, **kwargs)

    def pool(request: Request):
        return request.app.state.pool

    def current(request: Request, conn) -> accounts.Session:
        session = accounts.session_for(conn, request.headers.get(SESSION_HEADER), now())
        if session is None:
            raise _refuse(401, SIGN_IN_FIRST)
        return session

    def changing(request: Request, conn) -> accounts.Session:
        session = current(request, conn)
        if not accounts.csrf_matches(session.token, request.headers.get(CSRF_HEADER)):
            raise _refuse(403, FORGED)
        return session

    def team_errors(run):
        """Run ``run`` mapping the teams module's refusals to answers."""
        try:
            return run()
        except teams.NotFound:
            raise _refuse(404, NOT_FOUND) from None
        except teams.OwnersOnly:
            raise _refuse(403, OWNERS_ONLY) from None
        except teams.LastOwner:
            raise _refuse(409, LAST_OWNER) from None
        except teams.LimitReached as exc:
            status = 429 if "Try again" in exc.message else 422
            raise _refuse(status, exc.message) from None

    def name_of(raw: str) -> str:
        try:
            return teams.clean_name(raw)
        except teams.InvalidName:
            raise _refuse(422, BAD_NAME) from None

    def channel_name_of(raw: str) -> str:
        try:
            return teams.clean_channel_name(raw)
        except teams.InvalidName:
            raise _refuse(422, BAD_CHANNEL) from None

    # --- one reader's email ----------------------------------------------------------------------

    def email_out(prefs: dict) -> dict:
        return {
            **prefs,
            "alert_levels": list(settings.alert_levels),
            "digest_day": "monday",
            "sending": settings.sign_in_available,
        }

    @route("get", "/v1/account/email")
    def get_email(request: Request):
        with pool(request).connection() as conn:
            session = current(request, conn)
            return email_out(alerts.preferences(conn, session.account_id))

    @route("put", "/v1/account/email")
    async def put_email(request: Request):
        body = await _body(request, EmailPrefsIn)

        def change():
            with pool(request).connection() as conn:
                session = changing(request, conn)
                return alerts.set_preferences(
                    conn, session.account_id, now(), alerts=body.alerts, digest=body.digest
                )

        return email_out(await run_in_threadpool(change))

    @route("post", "/v1/email/unsubscribe")
    async def unsubscribe(request: Request):
        """One-click unsubscribe: no session, no forgery token (a mail provider posts it)."""
        body = await _body(request, TokenIn)

        def stop():
            with pool(request).connection() as conn:
                return alerts.unsubscribe(conn, settings.link_signing_key, body.token)

        stopped = await run_in_threadpool(stop)
        if stopped is None:
            raise _refuse(400, BAD_LINK)
        return stopped

    @route("post", "/v1/email/never")
    async def never(request: Request):
        body = await _body(request, TokenIn)

        def block():
            with pool(request).connection() as conn:
                return teams.never(conn, settings.link_signing_key, body.token, now())

        if not await run_in_threadpool(block):
            raise _refuse(400, BAD_LINK)
        return {"blocked": True}

    # --- teams -----------------------------------------------------------------------------------

    @route("get", "/v1/teams")
    def list_teams(request: Request):
        with pool(request).connection() as conn:
            session = current(request, conn)
            return {"teams": teams.list_for(conn, session.account_id)}

    @route("post", "/v1/teams", status_code=201)
    async def create_team(request: Request):
        body = await _body(request, TeamIn)
        name = name_of(body.name)

        def make():
            with pool(request).connection() as conn:
                session = changing(request, conn)
                team_id = teams.create(conn, session.account_id, name, now())
                return teams.detail(conn, settings, session.account_id, team_id)

        return await run_in_threadpool(lambda: team_errors(make))

    @route("get", "/v1/teams/{team_id}")
    def get_team(request: Request, team_id: uuid.UUID):
        with pool(request).connection() as conn:
            session = current(request, conn)
            return team_errors(lambda: teams.detail(conn, settings, session.account_id, team_id))

    @route("patch", "/v1/teams/{team_id}")
    async def rename_team(request: Request, team_id: uuid.UUID):
        body = await _body(request, TeamIn)
        name = name_of(body.name)

        def change():
            with pool(request).connection() as conn:
                session = changing(request, conn)
                teams.rename(conn, session.account_id, team_id, name)
                return teams.detail(conn, settings, session.account_id, team_id)

        return await run_in_threadpool(lambda: team_errors(change))

    @route("delete", "/v1/teams/{team_id}", status_code=204)
    def delete_team(request: Request, team_id: uuid.UUID):
        with pool(request).connection() as conn:
            session = changing(request, conn)
            team_errors(lambda: teams.delete(conn, session.account_id, team_id))
        return Response(status_code=204, headers=NO_STORE)

    @route("patch", "/v1/teams/{team_id}/members/{member_id}")
    async def set_role(request: Request, team_id: uuid.UUID, member_id: uuid.UUID):
        body = await _body(request, RoleIn)

        def change():
            with pool(request).connection() as conn:
                session = changing(request, conn)
                return teams.set_role(conn, session.account_id, team_id, member_id, body.role)

        return await run_in_threadpool(lambda: team_errors(change))

    @route("delete", "/v1/teams/{team_id}/members/{member_id}", status_code=204)
    def remove_member(request: Request, team_id: uuid.UUID, member_id: uuid.UUID):
        with pool(request).connection() as conn:
            session = changing(request, conn)
            team_errors(lambda: teams.remove_member(conn, session.account_id, team_id, member_id))
        return Response(status_code=204, headers=NO_STORE)

    # --- tools -----------------------------------------------------------------------------------

    @route("post", "/v1/teams/{team_id}/tools", status_code=201)
    async def add_tool(request: Request, team_id: uuid.UUID):
        body = await _body(request, ToolIn)
        if (body.key is None) == (body.name is None):
            raise _refuse(422, BAD_REQUEST)
        try:
            wanted = accounts.resolve_service(key=body.key, name=body.name)
        except (KeyError, ValueError):
            raise _refuse(422, "Choose a tool from the list, or type its name.") from None
        if wanted[0] is None and teams.looks_like_address(wanted[1]):
            raise _refuse(422, BAD_TOOL)

        def add():
            with pool(request).connection() as conn:
                session = changing(request, conn)
                added, _ = teams.add_tools(
                    conn, session.account_id, team_id, [wanted], now(), all_or_nothing=True
                )
                return teams.tool_out(added[0])

        return await run_in_threadpool(lambda: team_errors(add))

    @route("post", "/v1/teams/{team_id}/tools/import")
    async def import_tools(request: Request, team_id: uuid.UUID):
        body = await _body(request, ToolsIn)
        wanted = []
        for name in body.names:
            try:
                resolved = accounts.resolve_service(name=name)
            except ValueError:
                continue
            # A typed name appears in colleagues' emails and chat posts: never one shaped like
            # a link (catalog names, such as Node.js, are ours and kept).
            if resolved[0] is None and teams.looks_like_address(resolved[1]):
                continue
            wanted.append(resolved)

        def add():
            with pool(request).connection() as conn:
                session = changing(request, conn)
                return teams.add_tools(
                    conn, session.account_id, team_id, wanted, now(), all_or_nothing=False
                )

        added, skipped = await run_in_threadpool(lambda: team_errors(add))
        unique = list({t.id: t for t in added}.values())
        return {"tools": [teams.tool_out(t) for t in unique], "not_added": skipped}

    @route("delete", "/v1/teams/{team_id}/tools/{tool_id}", status_code=204)
    def remove_tool(request: Request, team_id: uuid.UUID, tool_id: uuid.UUID):
        with pool(request).connection() as conn:
            session = changing(request, conn)
            if not team_errors(
                lambda: teams.remove_tool(conn, session.account_id, team_id, tool_id)
            ):
                raise _refuse(404, NOT_FOUND)
        return Response(status_code=204, headers=NO_STORE)

    # --- chat channels ---------------------------------------------------------------------------

    @route("post", "/v1/teams/{team_id}/channels", status_code=201)
    async def add_channel(request: Request, team_id: uuid.UUID):
        body = await _body(request, ChannelIn)
        if not vault.available:
            raise _refuse(503, CHANNELS_OFF)
        try:
            url = webhooks.check_url(body.kind, body.url)
        except webhooks.InvalidWebhook:
            raise _refuse(422, BAD_WEBHOOK) from None
        label = channel_name_of(body.label) if body.label is not None else None

        def add():
            with pool(request).connection() as conn:
                session = changing(request, conn)
                return teams.add_channel(
                    conn, vault, session.account_id, team_id, body.kind, url, label, now()
                )

        return await run_in_threadpool(lambda: team_errors(add))

    @route("post", "/v1/teams/{team_id}/channels/{channel_id}/test")
    async def test_channel(request: Request, team_id: uuid.UUID, channel_id: uuid.UUID):
        def prepare():
            with pool(request).connection() as conn:
                session = changing(request, conn)
                teams.membership(conn, session.account_id, team_id, owner=True)
                teams.channel(conn, team_id, channel_id)
                return teams.team_name(conn, team_id), teams.channel_target(conn, vault, channel_id)

        name, target = await run_in_threadpool(lambda: team_errors(prepare))
        if target is None:
            raise _refuse(503, CHANNELS_OFF)
        if not tests_by_team.take(team_id, now()):
            raise _refuse(429, TOO_MANY_TESTS)
        kind, url = target
        outcome = await webhooks.post(
            url,
            teams.test_message(settings, kind, name),
            user_agent=settings.user_agent,
            resolver=getattr(request.app.state, "webhook_resolver", None)
            or webhooks.system_resolver,
            transport=getattr(request.app.state, "webhook_transport", None),
        )

        def record():
            with pool(request).connection() as conn:
                teams.record_outcome(conn, channel_id, outcome, now())

        await run_in_threadpool(record)
        return {"ok": True} if outcome.ok else {"ok": False, "reason": outcome.reason}

    @route("post", "/v1/teams/{team_id}/channels/{channel_id}/enable")
    def enable_channel(request: Request, team_id: uuid.UUID, channel_id: uuid.UUID):
        with pool(request).connection() as conn:
            session = changing(request, conn)
            return team_errors(
                lambda: teams.enable_channel(conn, session.account_id, team_id, channel_id)
            )

    @route("delete", "/v1/teams/{team_id}/channels/{channel_id}", status_code=204)
    def remove_channel(request: Request, team_id: uuid.UUID, channel_id: uuid.UUID):
        with pool(request).connection() as conn:
            session = changing(request, conn)
            if not team_errors(
                lambda: teams.remove_channel(conn, session.account_id, team_id, channel_id)
            ):
                raise _refuse(404, NOT_FOUND)
        return Response(status_code=204, headers=NO_STORE)

    # --- colleagues' weekly email ----------------------------------------------------------------

    @route("post", "/v1/teams/{team_id}/recipients", status_code=201)
    async def invite(request: Request, team_id: uuid.UUID):
        body = await _body(request, RecipientIn)
        try:
            email = accounts.normalise_email(body.email)
        except accounts.InvalidEmail:
            raise _refuse(422, BAD_EMAIL) from None

        def add():
            with pool(request).connection() as conn:
                session = changing(request, conn)
                teams.membership(conn, session.account_id, team_id, owner=True)
                if not invites_by_account.take(session.account_id, now()):
                    raise teams.LimitReached(TOO_MANY_INVITES)
                return teams.invite(conn, settings, session.account_id, team_id, email, now())

        return await run_in_threadpool(lambda: team_errors(add))

    @route("delete", "/v1/teams/{team_id}/recipients/{recipient_id}", status_code=204)
    def remove_recipient(request: Request, team_id: uuid.UUID, recipient_id: uuid.UUID):
        with pool(request).connection() as conn:
            session = changing(request, conn)
            if not team_errors(
                lambda: teams.remove_recipient(conn, session.account_id, team_id, recipient_id)
            ):
                raise _refuse(404, NOT_FOUND)
        return Response(status_code=204, headers=NO_STORE)

    @route("post", "/v1/teams/invitations/confirm")
    async def confirm(request: Request):
        """Confirm a colleague's address. A session is optional; when one is sent it must be
        valid and carry the forgery token, and a matching address also joins the team."""
        body = await _body(request, TokenIn)

        def use():
            with pool(request).connection() as conn:
                session = None
                if request.headers.get(SESSION_HEADER):
                    session = changing(request, conn)
                return teams.confirm(conn, body.token, now(), session)

        try:
            return await run_in_threadpool(use)
        except teams.InvalidToken:
            raise _refuse(400, BAD_LINK) from None

    # --- the admin summary -----------------------------------------------------------------------

    @route("get", "/v1/teams/{team_id}/summary")
    def summary(
        request: Request,
        team_id: uuid.UUID,
        days: Annotated[int, Query()] = 30,
    ):
        if days not in teams.SUMMARY_DAYS:
            raise _refuse(422, BAD_REQUEST)
        with pool(request).connection() as conn:
            session = current(request, conn)
            return team_errors(
                lambda: teams.summary(conn, settings, session.account_id, team_id, days, now())
            )
