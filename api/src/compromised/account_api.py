"""HTTP routes for accounts (#24). The domain rules are in ``compromised.accounts``.

Who may call: only the web app's server. Every route here needs WEB_SERVER_TOKEN in
X-Compromised-Web (when one is configured, which production requires). The browser never talks
to the API: it holds the session in an HTTP-only cookie on the site's own domain, and the web
server passes the token on in X-Compromised-Session, with the request-forgery token the page
was given in X-Compromised-CSRF for anything that changes state.

Caching: every answer here is about one reader and is ``no-store``, refusals included, except
``GET /v1/auth/status`` (the same for everyone, ``public, max-age=60``).

Nothing here logs an address, a token or a service name; the access log records the route
template only. Bodies are parsed here, not by FastAPI, so a refusal never repeats what was sent.
"""

import hmac
import json
import logging
import uuid
from collections.abc import Callable
from datetime import datetime
from typing import Annotated

from fastapi import BackgroundTasks, Depends, FastAPI, HTTPException, Query, Request, Response
from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictInt, StrictStr, ValidationError
from starlette.concurrency import run_in_threadpool

from compromised import accounts, config, mail, matching, reactions, shares, storage
from compromised.pipeline import guidance

log = logging.getLogger("compromised.api")

SESSION_HEADER = "x-compromised-session"
CSRF_HEADER = "x-compromised-csrf"
WEB_TOKEN_HEADER = "x-compromised-web"
CLIENT_HEADER = "x-compromised-client"
NO_STORE = {"Cache-Control": "no-store"}

BAD_EMAIL = "Enter an email address, like name@example.com."
BAD_REQUEST = "This request is not one this service accepts."
LINK_INVALID = "This sign-in link has expired or was already used."
SIGN_IN_OFF = "Signing in is not available right now."
SIGN_IN_FIRST = "Sign in first."
FORGED = "This request did not come from the site's own page."
NOT_FRESH = "fresh_sign_in_required"
NOT_FOUND = "Not found."
BAD_DISPLAY_NAME = (
    "Use 1 to 40 letters, numbers, spaces, dots, apostrophes or hyphens, with no email address"
    " or link."
)
MAX_PROGRESS_PER_SERVICE = 20

Binding = Annotated[StrictStr, Field(pattern=r"^[A-Za-z0-9_\-]{32,128}$")]


class LinkIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: Annotated[StrictStr, Field(max_length=320)]
    binding: Binding


class OpenLinkIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    token: Annotated[StrictStr, Field(max_length=10_000)]
    binding: Annotated[StrictStr, Field(max_length=128)] = ""
    email: Annotated[StrictStr, Field(max_length=320)] | None = None


ServiceName = Annotated[StrictStr, Field(min_length=1, max_length=accounts.MAX_SERVICE_NAME)]


class ServiceIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    key: Annotated[StrictStr, Field(min_length=1, max_length=100)] | None = None
    name: ServiceName | None = None


class DisplayNameIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    display_name: Annotated[StrictStr, Field(max_length=200)] | None


class ShareIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    event_id: StrictInt
    anonymous: StrictBool = False
    days: Annotated[StrictInt, Field(ge=1, le=shares.MAX_DAYS)] = shares.DEFAULT_DAYS


class ImportIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    names: list[ServiceName] = Field(min_length=1, max_length=accounts.MAX_IMPORT)


def _refuse(status: int, detail: str) -> HTTPException:
    return HTTPException(status_code=status, detail=detail, headers=NO_STORE)


async def _body(request: Request, model: type[BaseModel]) -> BaseModel:
    try:
        return model.model_validate(json.loads(await request.body()))
    except (ValueError, ValidationError):
        raise _refuse(422, BAD_REQUEST) from None


def no_store(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store"


def is_web_server(request: Request, settings: config.Settings) -> bool:
    """Whether the request carries WEB_SERVER_TOKEN (always true when none is configured, which
    production refuses)."""
    expected = settings.web_server_token
    if not expected:
        return True
    sent = request.headers.get(WEB_TOKEN_HEADER, "")
    return bool(sent and hmac.compare_digest(sent.encode(), expected.encode()))


def require_web_server(request: Request, settings: config.Settings) -> None:
    if not is_web_server(request, settings):
        raise _refuse(403, "Forbidden.")


def reader_session(
    request: Request, conn, settings: config.Settings, now: datetime
) -> accounts.Session | None:
    """The signed-in reader a public route is rendered for, if the web server names one."""
    if not is_web_server(request, settings):
        return None
    return accounts.session_for(conn, request.headers.get(SESSION_HEADER), now)


def register(app: FastAPI, settings: config.Settings, now: Callable[[], datetime]) -> None:
    mailer = mail.from_settings(settings)
    sign_in_on = settings.sign_in_available and mailer is not None

    def from_web_server(request: Request) -> None:
        """Only the web app's server may use accounts (module docstring)."""
        require_web_server(request, settings)

    # Routes are added to the app itself (not an included router, which the access log's route
    # templates do not see), each with these two dependencies.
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
        """The session of a request that changes something: it must carry the forgery token."""
        session = current(request, conn)
        if not accounts.csrf_matches(session.token, request.headers.get(CSRF_HEADER)):
            raise _refuse(403, FORGED)
        return session

    # --- sign-in ---------------------------------------------------------------------------------

    @app.get("/v1/auth/status")
    def auth_status(response: Response):
        """Whether signing in is on (an email provider and the site's address are configured)."""
        response.headers["Cache-Control"] = "public, max-age=60"
        return {"sign_in": sign_in_on}

    def send_link(message: mail.Message) -> None:
        try:
            mailer.send(message)
        except mail.MailFailed as exc:
            log.warning("sign-in email failed", extra={"reason": str(exc)})

    @route("post", "/v1/auth/links", status_code=202)
    async def request_link(request: Request, background: BackgroundTasks):
        """Email a sign-in link. The answer is the same whether or not the address has an
        account, and whether or not this address has had its share of links; the email is sent
        after the answer, so its sending time does not show in the answer's."""
        if not sign_in_on:
            raise _refuse(503, SIGN_IN_OFF)
        try:
            body = LinkIn.model_validate(json.loads(await request.body()))
        except (ValueError, ValidationError):
            raise _refuse(422, BAD_REQUEST) from None
        try:
            email = accounts.normalise_email(body.email)
        except accounts.InvalidEmail:
            raise _refuse(422, BAD_EMAIL) from None

        def store():
            with pool(request).connection() as conn:
                return accounts.request_link(conn, email, body.binding, now())

        token = await run_in_threadpool(store)
        if token is not None:
            background.add_task(
                send_link, accounts.sign_in_message(settings.site_url, email, token)
            )
        return {"status": "sent"}

    @route("post", "/v1/auth/sessions", status_code=201)
    async def open_link(request: Request):
        """Use a link. 201 with the new session's token (for the web server to put in an
        HTTP-only cookie) and whether the account was just created; 400 for a link that is
        unknown, used, expired or altered; 403 ``confirm_email`` when the link is opened in a
        browser that did not ask for it, until the address it was sent to is typed."""
        if not sign_in_on:
            raise _refuse(503, SIGN_IN_OFF)
        body = await _body(request, OpenLinkIn)
        replaces = request.headers.get(SESSION_HEADER)

        def use():
            with pool(request).connection() as conn:
                return accounts.open_link(
                    conn,
                    body.token,
                    binding=body.binding,
                    email=body.email,
                    replaces=replaces,
                    now=now(),
                )

        try:
            opened = await run_in_threadpool(use)
        except accounts.LinkInvalid:
            raise _refuse(400, LINK_INVALID) from None
        except accounts.ConfirmEmail:
            raise _refuse(403, "confirm_email") from None
        return {"session": opened.session_token, "new_account": opened.new_account}

    @route("post", "/v1/auth/sign-out", status_code=204)
    def sign_out(request: Request):
        with pool(request).connection() as conn:
            session = changing(request, conn)
            accounts.end_session(conn, session.account_id, session.id)
        return Response(status_code=204, headers=NO_STORE)

    # --- the account -----------------------------------------------------------------------------

    @route("get", "/v1/account")
    def account(request: Request):
        """The signed-in reader's own account: the only answer that carries their address. Also
        the forgery token the page must send back with every change."""
        with pool(request).connection() as conn:
            session = current(request, conn)
            name = storage.display_name(conn, session.account_id)
        return {
            "email": session.email,
            "display_name": name,
            "created_at": session.account_created_at,
            "csrf_token": accounts.csrf_token(session.token),
            "session": {
                "id": session.id,
                "signed_in_at": session.created_at,
                "fresh_until": session.created_at + accounts.FRESH_FOR,
            },
        }

    @route("get", "/v1/account/sessions")
    def sessions(request: Request):
        with pool(request).connection() as conn:
            session = current(request, conn)
            rows = accounts.list_sessions(conn, session.account_id, now())
        return {"sessions": [{**r, "current": r["id"] == session.id} for r in rows]}

    @route("delete", "/v1/account/sessions/{session_id}", status_code=204)
    def end_session(request: Request, session_id: uuid.UUID):
        """End one of the account's sessions (this one included). 404 for any other id,
        another account's included."""
        with pool(request).connection() as conn:
            session = changing(request, conn)
            if not accounts.end_session(conn, session.account_id, session_id):
                raise _refuse(404, NOT_FOUND)
        return Response(status_code=204, headers=NO_STORE)

    # --- My services -----------------------------------------------------------------------------

    def service_out(s: accounts.Service) -> dict:
        return {"id": s.id, "key": s.key, "name": s.name, "logo_key": s.logo_key}

    @route("get", "/v1/account/services")
    def services(request: Request):
        with pool(request).connection() as conn:
            session = current(request, conn)
            listed = accounts.list_services(conn, session.account_id)
            levels = accounts.highest_levels(conn, listed)
        return {
            "services": [{**service_out(s), "level": levels.get(s.id)} for s in listed],
            "limit": accounts.MAX_SERVICES,
        }

    @route("post", "/v1/account/services", status_code=201)
    async def add_service(request: Request):
        """Add one service: ``{"key": <catalog key>}`` or ``{"name": <free text>}``. A name the
        catalog knows is stored as that entry. Adding one already there returns it."""
        body = await _body(request, ServiceIn)
        if (body.key is None) == (body.name is None):
            raise _refuse(422, BAD_REQUEST)
        try:
            wanted = accounts.resolve_service(key=body.key, name=body.name)
        except (KeyError, ValueError):
            raise _refuse(422, "Choose a service from the list, or type its name.") from None

        def add():
            with pool(request).connection() as conn:
                session = changing(request, conn)
                added, _ = accounts.add_services(
                    conn, session.account_id, [wanted], now(), all_or_nothing=True
                )
                return added[0]

        try:
            return service_out(await run_in_threadpool(add))
        except accounts.TooManyServices:
            raise _refuse(
                422, f"You can keep up to {accounts.MAX_SERVICES} services. Remove one first."
            ) from None

    @route("post", "/v1/account/services/import")
    async def import_services(request: Request):
        """Add a set of names at once: the watch list a browser kept before signing in. Names
        already there are skipped; once the account holds the most it can, the rest are left
        out and counted in ``not_added``."""
        body = await _body(request, ImportIn)
        wanted = []
        for name in body.names:
            try:
                wanted.append(accounts.resolve_service(name=name))
            except ValueError:
                continue

        def add():
            with pool(request).connection() as conn:
                session = changing(request, conn)
                return accounts.add_services(
                    conn, session.account_id, wanted, now(), all_or_nothing=False
                )

        added, skipped = await run_in_threadpool(add)
        unique = list({s.id: s for s in added}.values())
        return {"services": [service_out(s) for s in unique], "not_added": skipped}

    @route("delete", "/v1/account/services/{service_id}", status_code=204)
    def remove_service(request: Request, service_id: uuid.UUID):
        with pool(request).connection() as conn:
            session = changing(request, conn)
            if not accounts.remove_service(conn, session.account_id, service_id):
                raise _refuse(404, NOT_FOUND)
        return Response(status_code=204, headers=NO_STORE)

    # --- reactions, ticked steps, display name and shares (docs/api-incident-substance.md) ------

    def live_event(conn, event_id: int) -> int:
        live = storage.live_event_id(conn, event_id)
        if live is None:
            raise _refuse(404, NOT_FOUND)
        return live

    def react(request: Request, event_id: int, kind: str, on: bool):
        with pool(request).connection() as conn:
            session = changing(request, conn)
            if kind not in reactions.REACTIONS:
                raise _refuse(404, NOT_FOUND)
            live = live_event(conn, event_id)
            storage.set_reaction(conn, session.account_id, live, kind, on, now())
            mine = storage.my_reactions(conn, session.account_id, live)
            return {
                "reactions": reactions.counts(storage.reaction_counts(conn, live)),
                "my_reactions": [k for k in reactions.REACTIONS if k in mine],
            }

    @route("put", "/v1/events/{event_id}/reactions/{kind}")
    def add_reaction(request: Request, event_id: int, kind: str):
        """React to an incident: one of each kind per account, so reacting again changes nothing."""
        return react(request, event_id, kind, True)

    @route("delete", "/v1/events/{event_id}/reactions/{kind}")
    def remove_reaction(request: Request, event_id: int, kind: str):
        """Take a reaction back; taking back one that is not there changes nothing."""
        return react(request, event_id, kind, False)

    def tick(request: Request, event_id: int, step_id: str, done: bool):
        from compromised import substance

        with pool(request).connection() as conn:
            session = changing(request, conn)
            live = live_event(conn, event_id)
            event = storage.get_event(conn, live)
            shown = substance.guidance_out(
                conn, event, serve_unreviewed=settings.serve_unreviewed_guidance
            )
            playbook = guidance.playbooks()[shown["playbook"]["id"]] if shown else None
            if playbook is None or playbook.step(step_id) is None:
                raise _refuse(404, NOT_FOUND)
            storage.set_step(conn, session.account_id, live, step_id, done, now())
            return substance.progress_out(
                [s["id"] for s in shown["steps"]],
                storage.steps_done(conn, session.account_id, live),
            )

    @route("put", "/v1/events/{event_id}/steps/{step_id}")
    def tick_step(request: Request, event_id: int, step_id: str):
        """Mark a guidance step done for this reader on this incident."""
        return tick(request, event_id, step_id, True)

    @route("delete", "/v1/events/{event_id}/steps/{step_id}")
    def untick_step(request: Request, event_id: int, step_id: str):
        return tick(request, event_id, step_id, False)

    @route("get", "/v1/account/progress")
    def progress(request: Request):
        """For each of the reader's services, the incidents involving it on which the reader
        ticked a step: how many of the steps shown are done, and whether all are."""
        from compromised import substance

        with pool(request).connection() as conn:
            session = current(request, conn)
            services = accounts.list_services(conn, session.account_id)
            ticked = storage.account_progress(conn, session.account_id)
            rows = []
            for event_id, done in ticked.items():
                event = storage.get_event(conn, event_id)
                shown = event and substance.guidance_out(
                    conn, event, serve_unreviewed=settings.serve_unreviewed_guidance
                )
                if shown:
                    state = substance.progress_out([s["id"] for s in shown["steps"]], done)
                    rows.append((event, state))
        rows.sort(key=lambda r: (r[0].published_at, r[0].id), reverse=True)
        out = []
        for service in services:
            incidents = [
                {
                    "id": event.id,
                    "headline": event.title,
                    "done_count": state["done_count"],
                    "total": state["total"],
                    "handled": state["handled"],
                }
                for event, state in rows
                if matching.reasons(event, [service])
            ][:MAX_PROGRESS_PER_SERVICE]
            out.append(
                {
                    "service_id": service.id,
                    "name": service.name,
                    "key": service.key,
                    "incidents": incidents,
                    "started": len(incidents),
                    "handled": sum(1 for i in incidents if i["handled"]),
                }
            )
        return {"services": out}

    @route("put", "/v1/account/display-name")
    async def set_display_name(request: Request):
        """Set or remove (null) the name shown on the reader's share links."""
        body = await _body(request, DisplayNameIn)
        try:
            name = accounts.normalise_display_name(body.display_name)
        except accounts.InvalidDisplayName:
            raise _refuse(422, BAD_DISPLAY_NAME) from None

        def store():
            with pool(request).connection() as conn:
                session = changing(request, conn)
                storage.set_display_name(conn, session.account_id, name)

        await run_in_threadpool(store)
        return {"display_name": name}

    @route("post", "/v1/shares", status_code=201)
    async def create_share(request: Request):
        """A share link for an incident, showing the reader's display name unless anonymous."""
        body = await _body(request, ShareIn)

        def make():
            with pool(request).connection() as conn:
                session = changing(request, conn)
                live = live_event(conn, body.event_id)
                return shares.create(
                    conn,
                    session.account_id,
                    live,
                    anonymous=body.anonymous,
                    days=body.days,
                    now=now(),
                )

        return await run_in_threadpool(make)

    # --- the curated feed ------------------------------------------------------------------------

    @route("get", "/v1/account/feed")
    def curated_feed(
        request: Request,
        limit: Annotated[int, Query(ge=1, le=storage.MAX_PAGE_SIZE)] = 20,
        cursor: Annotated[str | None, Query(max_length=200)] = None,
    ):
        """Incidents involving the reader's services, newest first, in the main list's shape and
        with its cursor, each saying which services matched and how (``because``). About one
        reader, so never stored by any cache."""
        from compromised.api import _curated_out  # the main list's event shape

        with pool(request).connection() as conn:
            session = current(request, conn)
            services = accounts.list_services(conn, session.account_id)
            try:
                page = accounts.feed_for(conn, services, limit=limit, cursor=cursor)
            except storage.InvalidCursor:
                raise _refuse(400, "Invalid cursor") from None
        return _curated_out(page, services, settings)

    # --- export and deletion ---------------------------------------------------------------------

    def fresh(session: accounts.Session) -> None:
        if not session.fresh(now()):
            raise _refuse(403, NOT_FRESH)

    @route("get", "/v1/account/export")
    def export(request: Request):
        """Everything stored about the account, as JSON. Needs a sign-in in the last 10
        minutes (403 ``fresh_sign_in_required`` otherwise)."""
        with pool(request).connection() as conn:
            session = current(request, conn)
            fresh(session)
            return accounts.export(conn, session, now())

    @route("delete", "/v1/account", status_code=204)
    def delete_account(request: Request):
        """Delete the account: its address, services, sessions and outstanding sign-in links.
        Needs a sign-in in the last 10 minutes and the forgery token."""
        with pool(request).connection() as conn:
            session = changing(request, conn)
            fresh(session)
            accounts.delete_account(conn, session)
        return Response(status_code=204, headers=NO_STORE)
