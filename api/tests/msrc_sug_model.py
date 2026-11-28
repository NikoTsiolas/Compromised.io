"""A model of the MSRC SUG API's vulnerability endpoint, served by the local stub server.

What it models, and where each behaviour was seen (docs/wiki/feed-scope-and-sources.md):
- ``$filter`` with ``and``/``or`` terms on ``releaseDate ge``, ``latestRevisionDate ge``,
  ``isMariner eq`` and ``cveNumber eq``. Real queries of 3 ``cveNumber`` terms worked; 25, 26
  and 40 terms got HTTP 400 "Failed validating query options". The real limit lies between 4 and
  24 terms; the model refuses anything over 3, the largest count shown to work. The 400 body's
  wording is from the diagnosis; its JSON shape is synthetic (the real body was not captured).
- Paging as captured on 2026-11-28: rows newest release first, a page of ``page_size`` rows
  (500 for real), ``@odata.count`` for the whole match and ``@odata.nextLink`` with ``$skip`` on
  the ``sugodata`` path while more rows remain.
"""

import json
import re
from collections.abc import Callable
from datetime import datetime
from urllib.parse import parse_qs, quote, urlsplit

from tests.stub_server import Reply, StubServer

PATH = "/sug/v2.0/en-US/vulnerability"
NEXT_PATH = "/sug/v2.0/sugodata/v2.0/en-US/vulnerability"  # where real nextLinks point
MAX_TERMS = 3
REJECTED = json.dumps(
    {"error": {"code": "", "message": "Failed validating query options"}}  # synthetic shape
).encode()
TERM = re.compile(
    r"^\(?\s*(?:(?P<date_field>releaseDate|latestRevisionDate) ge (?P<date>\S+)"
    r"|isMariner eq (?P<mariner>true|false)"
    r"|cveNumber eq '(?P<cve>[^']+)')\s*\)?$"
)


class SugModel:
    def __init__(self, stub: StubServer, rows: list[dict], *, page_size: int = 500):
        self.stub = stub
        self.rows = rows
        self.page_size = page_size
        # Called with each request's ``$skip``; a Reply it returns is sent instead (faults).
        self.fault: Callable[[int], Reply | None] = lambda skip: None
        self.replies: list[int] = []  # status of every answer, in order
        stub.route(PATH, self.answer)
        stub.route(NEXT_PATH, self.answer)

    @property
    def endpoint(self) -> str:
        return self.stub.url(PATH)

    def requests(self) -> list[str]:
        """Each request's ``$filter``, in order."""
        return [
            parse_qs(urlsplit(r.path).query).get("$filter", [""])[0]
            for r in self.stub.requests
            if r.path.startswith((PATH, NEXT_PATH))
        ]

    def answer(self, path: str, headers: dict[str, str] | None = None) -> Reply:
        query = parse_qs(urlsplit(path).query)
        skip = int(query.get("$skip", ["0"])[0])
        reply = self.fault(skip) or self._page(query.get("$filter", [""])[0], skip)
        self.replies.append(reply.status)
        return reply

    def _page(self, filter_: str, skip: int) -> Reply:
        match = self._matcher(filter_)
        if match is None:
            return Reply(400, REJECTED, {"Content-Type": "application/json"})
        found = sorted(
            (r for r in self.rows if match(r)), key=lambda r: _when(r["releaseDate"]), reverse=True
        )
        body = {
            "@odata.context": "https://api.msrc.microsoft.com/sug/v2.0/sugodata/v2.0/en-US/"
            "$metadata#vulnerability",
            "@odata.count": len(found),
            "value": found[skip : skip + self.page_size],
        }
        if skip + self.page_size < len(found):
            body["@odata.nextLink"] = self.stub.url(
                f"{NEXT_PATH}?$filter={quote(filter_, safe='')}&$skip={skip + self.page_size}"
            )
        return Reply(200, json.dumps(body).encode(), {"Content-Type": "application/json"})

    def _matcher(self, filter_: str) -> Callable[[dict], bool] | None:
        joiner = " or " if " or " in filter_ else " and "
        terms = [t for t in filter_.split(joiner) if t.strip()]
        if not terms or len(terms) > MAX_TERMS:
            return None
        tests = []
        for term in terms:
            m = TERM.match(term.strip())
            if m is None:
                return None
            tests.append(_test(m))
        combine = any if joiner == " or " else all
        return lambda row: combine(t(row) for t in tests)


def _test(m: re.Match) -> Callable[[dict], bool]:
    if m["date_field"]:
        field, since = m["date_field"], _when(m["date"])
        return lambda row: _when(row[field]) >= since
    if m["mariner"]:
        wanted = m["mariner"] == "true"
        return lambda row: bool(row.get("isMariner")) == wanted
    return lambda row: row["cveNumber"] == m["cve"]


def _when(value: str) -> datetime:
    return datetime.fromisoformat(value)
