"""HTTP routes for comments (docs/api-comments.md). The rules are in ``compromised.comments`` and
``compromised.comment_text``; review is a command on Niko's machine (``compromised.moderate``),
never a route.

Reading is public; posting, reporting and deleting need a signed-in reader through the web app's
server, with the request-forgery token (as for reactions, compromised.account_api). Nothing here
logs comment text, an address or a token.
"""

import json
from collections.abc import Callable
from datetime import datetime
from typing import Annotated

from fastapi import Depends, FastAPI, Query, Request, Response
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictStr, ValidationError

from compromised import accounts, comments, config, storage
from compromised.account_api import (
    BAD_REQUEST,
    CSRF_HEADER,
    FORGED,
    NO_STORE,
    NOT_FOUND,
    SESSION_HEADER,
    SIGN_IN_FIRST,
    reader_session,
    require_web_server,
)


class CommentIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    # The filter's own limit applies after tidying; this only bounds what is read.
    text: Annotated[StrictStr, Field(max_length=5000)]
    anonymous: StrictBool = False


def _refused(status: int, detail: str, rule: str | None = None) -> JSONResponse:
    body = {"detail": detail} if rule is None else {"detail": detail, "rule": rule}
    return JSONResponse(body, status_code=status, headers=NO_STORE)


class _Stop(Exception):
    def __init__(self, response: JSONResponse):
        self.response = response


def register(app: FastAPI, settings: config.Settings, now: Callable[[], datetime]) -> None:
    def from_web_server(request: Request) -> None:
        require_web_server(request, settings)

    guarded = [Depends(from_web_server)]

    def pool(request: Request):
        return request.app.state.pool

    def changing(request: Request, conn) -> accounts.Session:
        session = accounts.session_for(conn, request.headers.get(SESSION_HEADER), now())
        if session is None:
            raise _Stop(_refused(401, SIGN_IN_FIRST))
        if not accounts.csrf_matches(session.token, request.headers.get(CSRF_HEADER)):
            raise _Stop(_refused(403, FORGED))
        return session

    def run(request: Request, work):
        try:
            with pool(request).connection() as conn:
                return work(conn)
        except _Stop as stop:
            return stop.response
        except comments.Refused as refused:
            return _refused(refused.status, refused.detail, refused.rule)

    @app.get("/v1/events/{event_id}/comments")
    def list_comments(
        request: Request,
        response: Response,
        event_id: int,
        limit: Annotated[int, Query(ge=1, le=comments.MAX_PAGE_SIZE)] = comments.PAGE_SIZE,
        after: Annotated[int | None, Query(ge=0)] = None,
    ):
        """Approved comments, oldest first, with the real count, the warning the comment box
        shows, and (for a signed-in reader) their own comments still waiting."""

        def work(conn):
            live = storage.live_event_id(conn, event_id)
            if live is None:
                return _refused(404, NOT_FOUND)
            session = reader_session(request, conn, settings, now())
            response.headers["Cache-Control"] = "no-store" if session else "public, max-age=60"
            return comments.page(
                conn,
                live,
                viewer=session.account_id if session else None,
                limit=limit,
                after=after,
            )

        return run(request, work)

    @app.post("/v1/events/{event_id}/comments", status_code=201, dependencies=guarded)
    async def post_comment(request: Request, event_id: int):
        """Post a comment. It is held until reviewed; only its author sees it meanwhile."""
        try:
            body = CommentIn.model_validate(json.loads(await request.body()))
        except (ValueError, ValidationError):
            return _refused(422, BAD_REQUEST)

        def work(conn):
            session = changing(request, conn)
            live = storage.live_event_id(conn, event_id)
            if live is None:
                return _refused(404, NOT_FOUND)
            comment = comments.post(
                conn,
                session.account_id,
                live,
                body.text,
                anonymous=body.anonymous,
                now=now(),
            )
            return JSONResponse(
                json.loads(json.dumps({"comment": comment}, default=str)),
                status_code=201,
                headers=NO_STORE,
            )

        return run(request, work)

    @app.post("/v1/comments/{comment_id}/report", status_code=202, dependencies=guarded)
    def report_comment(request: Request, comment_id: int):
        """Report a public comment: it is hidden again until reviewed. Once per reader."""

        def work(conn):
            session = changing(request, conn)
            if not comments.report(conn, session.account_id, comment_id):
                return _refused(404, NOT_FOUND)
            return JSONResponse({"reported": True}, status_code=202, headers=NO_STORE)

        return run(request, work)

    @app.delete("/v1/comments/{comment_id}", status_code=204, dependencies=guarded)
    def delete_comment(request: Request, comment_id: int):
        """The author deletes their own comment."""

        def work(conn):
            session = changing(request, conn)
            if not comments.delete_own(conn, session.account_id, comment_id):
                return _refused(404, NOT_FOUND)
            return Response(status_code=204, headers=NO_STORE)

        return run(request, work)
