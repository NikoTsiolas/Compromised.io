"""Microsoft severity lookup (#17), through the worker against the local HTTPS stub server.

The stub plays the MSRC Update Guide feed (the real captured sample) and a model of the SUG API
(tests/msrc_sug_model.py) holding real captured rows: it refuses filters of more terms than were
shown to work, with the 400 Microsoft gave, and pages its answers as Microsoft does.
"""

import json
from dataclasses import replace
from datetime import UTC, datetime, timedelta

import pytest

from compromised import storage
from compromised.pipeline import msrc
from compromised.pipeline.fetcher import FetchPolicy
from compromised.sources import MSRC_SUG, by_id
from compromised.worker import run_once
from tests.msrc_sug_model import SugModel
from tests.samples import real_sample, synthetic_sample
from tests.stub_server import Reply, StubServer

T0 = datetime(2026, 11, 28, 18, 0, tzinfo=UTC)
FEED_PATH = "/update-guide/rss"
POLICY = FetchPolicy(
    user_agent="Compromised/test",
    allowed_hosts=frozenset({"localhost"}),
    max_attempts=1,
    backoff_seconds=0,
)


def rows(*names: str, synthetic: tuple[str, ...] = ()) -> list[dict]:
    """SUG rows from captured answers (later files win for a CVE found twice)."""
    by_cve = {}
    for body in [real_sample(n) for n in names] + [synthetic_sample(n) for n in synthetic]:
        for row in json.loads(body)["value"]:
            by_cve[row["cveNumber"]] = row
    return list(by_cve.values())


REAL_ROWS = ("msrc-sug.json", "msrc-sug-CVE-2026-70197.json", "msrc-sug-window.json")


class Feed:
    """The real feed sample with an ETag, answering 304 to a request that sends the current one
    back. Changing ``etag`` stands for Microsoft publishing a new revision."""

    def __init__(self):
        self.etag = '"msrc-v1"'

    def __call__(self, path: str, headers: dict[str, str]) -> Reply:
        if headers.get("if-none-match") == self.etag:
            return Reply(304)
        return Reply(200, real_sample("msrc-update-guide.xml"), {"ETag": self.etag})


@pytest.fixture
def stub():
    with StubServer() as server:
        server.feed = Feed()
        server.route(FEED_PATH, server.feed)
        yield server


def poll(conn, stub: StubServer, sug: SugModel, now: datetime):
    feed = replace(by_id("msrc-update-guide"), endpoint=stub.url(FEED_PATH))

    async def go():
        async with stub.client() as client:
            return await run_once(
                conn,
                client=client,
                policy=POLICY,
                sources=[feed],
                sug=replace(MSRC_SUG, endpoint=sug.endpoint),
                now=now,
            )

    return go()


def titles(conn) -> list[str]:
    return sorted(e.title for e in storage.list_events(conn, limit=100).events)


VISIO = "Microsoft Update Guide: Microsoft Office Visio Remote Code Execution Vulnerability (CVE-2026-112732)"


async def test_a_fresh_database_completes_its_first_poll_without_a_400_in_bounded_pages(conn, stub):
    sug = SugModel(stub, rows(*REAL_ROWS), page_size=2)

    outcomes = await poll(conn, stub, sug, T0)

    assert outcomes["msrc-update-guide"].error is None
    assert 400 not in sug.replies
    # Released inside the window and not Mariner: Visio, PowerPoint, an Edge pickup (2 pages).
    assert sug.replies == [200, 200]
    assert len(sug.requests()) <= msrc.MAX_PAGES
    assert titles(conn) == [VISIO]
    [event] = storage.list_events(conn, limit=100).events
    assert event.published_at == datetime(2026, 11, 24, 16, 0, tzinfo=UTC)  # Microsoft's release


async def test_an_old_cve_re_revised_inside_the_window_is_not_imported(conn, stub):
    # Real: CVE-2026-72965's only revision in the feed sample is 23 Nov, but Microsoft released
    # it on 8 Sep. Synthetic: its rating is raised to Critical and exploited, so only its age
    # keeps it out.
    sug = SugModel(stub, rows(*REAL_ROWS, synthetic=("msrc-sug-rerevised.json",)))

    await poll(conn, stub, sug, T0)

    assert titles(conn) == [VISIO]


async def test_a_failed_lookup_page_leaves_the_rest_ingested_and_is_asked_again_next_poll(
    conn, stub
):
    sug = SugModel(stub, rows(*REAL_ROWS), page_size=1)  # Visio is the newest: page 1
    sug.fault = lambda skip: Reply(503) if skip == 1 else None

    first = await poll(conn, stub, sug, T0)

    assert first["msrc-update-guide"].error is None
    assert first["msrc-update-guide"].lookup_error == "HTTP 503"
    assert titles(conn) == [VISIO]

    sug.fault = lambda skip: None
    stub.requests.clear()
    second = await poll(conn, stub, sug, T0 + timedelta(hours=1))

    assert second["msrc-update-guide"].lookup_error is None
    # The feed was fetched without validators, and the whole window asked for again.
    [feed_request] = [r for r in stub.requests if r.path == FEED_PATH]
    assert "if-none-match" not in feed_request.headers
    assert "latestRevisionDate" not in sug.requests()[0]


async def test_a_failing_lookup_is_retried_with_backoff_without_failing_the_source(conn, stub):
    sug = SugModel(stub, rows(*REAL_ROWS))
    sug.fault = lambda skip: Reply(400, b'{"error": "synthetic"}')
    asked = []
    for hours in (0, 1, 2, 3, 4, 5, 6, 7):
        before = len(sug.requests())
        outcome = await poll(conn, stub, sug, T0 + timedelta(hours=hours))
        assert outcome["msrc-update-guide"].error is None
        if len(sug.requests()) > before:
            asked.append(hours)

    # Failures 1, 2, 3 wait 1 h, 2 h, 4 h before the next attempt.
    assert asked == [0, 1, 3, 7]
    assert titles(conn) == []


async def test_a_later_poll_asks_only_for_revisions_and_picks_up_a_re_rating(conn, stub):
    found = rows(*REAL_ROWS)
    sug = SugModel(stub, found)
    await poll(conn, stub, sug, T0)

    # Synthetic re-rating: Microsoft marks the Visio flaw exploited half an hour later.
    visio = next(r for r in found if r["cveNumber"] == "CVE-2026-112732")
    visio.update(exploited="Yes", latestRevisionDate="2026-11-28T10:30:00-08:00")
    stub.feed.etag = '"msrc-v2"'
    await poll(conn, stub, sug, T0 + timedelta(hours=1))

    assert sug.requests()[-1] == (
        "releaseDate ge 2026-10-29T19:00:00Z and latestRevisionDate ge 2026-11-27T18:00:00Z"
        " and isMariner eq false"
    )
    [event] = storage.list_events(conn, limit=100).events
    [record] = storage.event_records(conn, event.id)
    assert record.metadata["exploited"] is True


async def test_lookup_requests_per_poll_stop_at_the_page_cap(conn, stub, monkeypatch):
    monkeypatch.setattr(msrc, "MAX_PAGES", 2)
    sug = SugModel(stub, rows(*REAL_ROWS), page_size=1)  # 3 pages of rows in the window

    outcomes = await poll(conn, stub, sug, T0)

    assert len(sug.requests()) == 2
    assert outcomes["msrc-update-guide"].lookup_error is None
    assert titles(conn) == [VISIO]  # newest first: what the cap leaves out is the oldest
