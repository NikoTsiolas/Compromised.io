"""Ingestion worker process.

uv run python -m compromised.worker          # poll every source on its own interval, forever
uv run python -m compromised.worker --once   # one pass over every source, then exit

Each source is due ``interval_seconds`` after its last check (stored in the database, so a
restart does not re-poll everything). Due sources are fetched concurrently and stored one by
one. A source that fails to fetch or parse is recorded as failing and never stops the others.

With ANTHROPIC_API_KEY set, each new event is enriched by the model (pipeline.enricher) up to
ENRICHMENT_DAILY_CAP calls a day, and each pass retries events still awaiting enrichment.
Without the key the worker runs on the rule classifier alone.
"""

import argparse
import asyncio
import logging
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

import httpx
import psycopg

from compromised import config, logs, mail, notify, storage
from compromised.pipeline import ParseError, ingest, msrc
from compromised.pipeline.enricher import Enricher
from compromised.pipeline.fetcher import FetchError, FetchPolicy, FetchResult, Validators, fetch
from compromised.pipeline.previews import fill_previews
from compromised.pipeline.tailor import Tailorer
from compromised.pipeline.verdict import Assessor
from compromised.sources import MSRC_SUG, REGISTRY, Source, allowed_hosts

log = logging.getLogger("compromised.worker")

TICK_SECONDS = 15
# A later lookup asks for CVEs revised since the last good one, less this overlap, so a revision
# Microsoft published while the feed lagged behind is not missed.
REVISION_OVERLAP = timedelta(days=1)
LOOKUP_BACKOFF_CAP = timedelta(hours=24)


@dataclass(frozen=True)
class Fetched:
    result: FetchResult
    lookup: msrc.Lookup | None = None  # MSRC only: Microsoft's ratings (SUG API)
    lookup_skipped: bool = False  # MSRC only: a failed lookup is still backing off

    @property
    def ratings(self) -> dict[str, msrc.Rating] | None:
        return self.lookup.ratings if self.lookup else None


@dataclass(frozen=True)
class PollOutcome:
    error: str | None = None
    not_modified: bool = False
    items: int | None = None  # None when nothing was parsed
    new_events: int = 0
    grouped: int = 0  # records that joined an event already stored
    lookup_error: str | None = None  # MSRC only: the SUG lookup failed; retried on a later poll


def due(conn: psycopg.Connection, sources: tuple[Source, ...], *, now: datetime) -> list[Source]:
    """Sources never checked, or whose last check is at least one interval old."""
    rows = storage.source_rows(conn, [s.id for s in sources])
    out = []
    for source in sources:
        last = rows.get(source.id, {}).get("last_attempt_at")
        if last is None or now - last >= timedelta(seconds=source.interval_seconds):
            out.append(source)
    return out


async def run_once(
    conn: psycopg.Connection,
    *,
    client: httpx.AsyncClient,
    policy: FetchPolicy,
    sources: tuple[Source, ...] | list[Source] = REGISTRY,
    now: datetime | None = None,
    enricher: Enricher | None = None,
    sug: Source = MSRC_SUG,
    tailorer: Tailorer | None = None,
    assessor: Assessor | None = None,
) -> dict[str, PollOutcome]:
    """Fetch and store each source once, recording its health; then enrich what still waits.
    ``sug`` is where MSRC ratings are looked up (its own row in ``sources`` holds the lookup's
    state; it is not a registry source and is never shown as one)."""
    now = now or datetime.now(UTC)
    validators = {}
    for source in sources:
        storage.upsert_source(conn, source)
        validators[source.id] = Validators(*storage.stored_validators(conn, source.id))
    storage.upsert_source(conn, sug)
    plan = _lookup_plan(storage.source_rows(conn, [sug.id]).get(sug.id, {}), sug, now)
    fetched = await asyncio.gather(
        *(_fetch(client, s, policy, validators[s.id], plan, sug, now) for s in sources)
    )
    outcomes = {
        source.id: _store(conn, source, result, now, enricher, sug)
        for source, result in zip(sources, fetched, strict=True)
    }
    if enricher is not None:
        try:
            enricher.enrich_pending(conn)
        except Exception:  # enrichment must never stop ingestion
            log.exception("enrichment pass failed")
    if tailorer is not None:
        try:
            tailorer.tailor_pending(conn)
        except Exception:  # nor may tailoring the general guidance
            log.exception("guidance tailoring pass failed")
    if assessor is not None:
        try:
            assessor.assess_pending(conn)
        except Exception:  # nor the verdict
            log.exception("verdict pass failed")
    # Records are stored before any article page is asked for a preview image, so a preview
    # can never hold up or undo ingestion. Publishers are worked through in parallel, each one
    # politely in sequence.
    await asyncio.gather(*(_previews(conn, client, policy, s) for s in sources))
    return outcomes


async def _previews(conn, client, policy, source: Source) -> None:
    try:
        outcome = await fill_previews(conn, client, policy, source)
    except Exception:  # never let a preview problem reach ingestion or other sources
        log.exception("previews failed", extra={"source": source.id})
        return
    if outcome.attempted:
        log.info(
            "previews",
            extra={"source": source.id, "pages": outcome.attempted, "found": outcome.found},
        )


@dataclass(frozen=True)
class LookupPlan:
    """When to ask the SUG API, and for what. ``revised_since`` is None on a first lookup (or one
    whose last success is older than the window): then the whole window is asked for."""

    due: bool
    revised_since: datetime | None


def _lookup_plan(row: dict, sug: Source, now: datetime) -> LookupPlan:
    failures = row.get("consecutive_failures") or 0
    last_attempt = row.get("last_attempt_at")
    due = (
        failures == 0 or last_attempt is None or now - last_attempt >= lookup_backoff(failures, sug)
    )
    last_success = row.get("last_success_at")
    return LookupPlan(due, last_success - REVISION_OVERLAP if last_success else None)


def lookup_backoff(failures: int, sug: Source = MSRC_SUG) -> timedelta:
    """Wait after ``failures`` failed lookups in a row: the lookup's interval, doubling, at most a
    day (with the hourly MSRC feed: the next poll, then 2 h, 4 h, ...)."""
    return min(
        timedelta(seconds=sug.interval_seconds) * 2 ** max(failures - 1, 0), LOOKUP_BACKOFF_CAP
    )


async def _fetch(
    client, source, policy, validators, plan: LookupPlan, sug: Source, now: datetime
) -> Fetched | FetchError:
    try:
        result = await fetch(client, source, policy, validators)
    except FetchError as exc:
        return exc
    if source.format != "msrc" or result.not_modified:
        return Fetched(result)
    if not plan.due:
        return Fetched(result, lookup_skipped=True)
    released_after = now - timedelta(days=source.backfill_days or 30)
    revised_since = plan.revised_since
    if revised_since is not None and revised_since <= released_after:
        revised_since = None  # the window already covers it
    lookup = await msrc.lookup(
        client, policy, released_after=released_after, revised_since=revised_since, sug=sug
    )
    return Fetched(result, lookup)


def _store(
    conn: psycopg.Connection,
    source: Source,
    fetched: Fetched | FetchError,
    now: datetime,
    enricher: Enricher | None = None,
    sug: Source = MSRC_SUG,
) -> PollOutcome:
    if isinstance(fetched, FetchError):
        return _failed(conn, source, now, str(fetched))
    result = fetched.result
    if result.not_modified:
        storage.record_success(
            conn,
            source.id,
            now,
            etag=result.validators.etag,
            last_modified=result.validators.last_modified,
        )
        log.info("not modified", extra={"source": source.id})
        return PollOutcome(not_modified=True)
    try:
        ingested = ingest(
            conn,
            source,
            result.body,
            fetched_at=now,
            ratings=fetched.ratings,
            enricher=enricher,
        )
    except ParseError as exc:
        return _failed(conn, source, now, str(exc))
    except Exception as exc:  # one source's bad data must not stop the others
        log.exception("ingest failed", extra={"source": source.id})
        return _failed(conn, source, now, f"ingest failed: {type(exc).__name__}")
    validators = result.validators
    lookup_error = None
    if source.format == "msrc":
        lookup_error = _record_lookup(conn, source, fetched, sug, now)
        if lookup_error is not None:
            # Not stored: the next poll fetches the feed in full and so can ask again.
            validators = Validators(None, None)
    storage.record_success(
        conn,
        source.id,
        now,
        etag=validators.etag,
        last_modified=validators.last_modified,
    )
    log.info(
        "ingested",
        extra={
            "source": source.id,
            "items": ingested.items,
            "new_events": ingested.new_events,
            "grouped": ingested.grouped,
        },
    )
    return PollOutcome(
        items=ingested.items,
        new_events=ingested.new_events,
        grouped=ingested.grouped,
        lookup_error=lookup_error,
    )


def _record_lookup(
    conn: psycopg.Connection, source: Source, fetched: Fetched, sug: Source, now: datetime
) -> str | None:
    """Record how the SUG lookup went; the error if the feed's ratings are still incomplete."""
    lookup = fetched.lookup
    if fetched.lookup_skipped or lookup is None:
        log.info("msrc lookup backing off", extra={"source": source.id})
        return "lookup backing off after failures"
    if lookup.error is not None:
        storage.record_failure(conn, sug.id, now, lookup.error)
        log.warning(
            "msrc lookup failed",
            extra={"source": source.id, "error": lookup.error, "requests": lookup.requests},
        )
        return lookup.error
    storage.record_success(conn, sug.id, now, etag=None, last_modified=None)
    log.info(
        "msrc lookup",
        extra={
            "source": source.id,
            "requests": lookup.requests,
            "rated": len(lookup.ratings),
            "truncated": lookup.truncated,
        },
    )
    return None


def _failed(conn: psycopg.Connection, source: Source, now: datetime, error: str) -> PollOutcome:
    storage.record_failure(conn, source.id, now, error)
    log.warning("source failed", extra={"source": source.id, "error": error})
    return PollOutcome(error=error)


def enricher_from(settings: config.Settings) -> Enricher | None:
    """The model enricher when an API key is configured; None means rules only."""
    if not settings.anthropic_api_key:
        return None
    from compromised.pipeline.claude import ClaudeClient

    return Enricher(
        ClaudeClient(settings.anthropic_api_key), daily_cap=settings.enrichment_daily_cap
    )


def tailorer_from(settings: config.Settings) -> Tailorer | None:
    """The guidance tailorer when an API key is configured; None means the rules' choice only.
    It shares the enrichment's daily cap."""
    if not settings.anthropic_api_key:
        return None
    from compromised.pipeline.claude import MODEL, ClaudeClient

    return Tailorer(
        ClaudeClient(settings.anthropic_api_key),
        daily_cap=settings.enrichment_daily_cap,
        model=MODEL,
    )


def assessor_from(settings: config.Settings) -> Assessor | None:
    """The verdict assessor when an API key is configured; None means the rules' verdict only.
    It shares the enrichment's daily cap."""
    if not settings.anthropic_api_key:
        return None
    from compromised.pipeline.claude import MODEL, ClaudeClient

    return Assessor(
        ClaudeClient(settings.anthropic_api_key),
        daily_cap=settings.enrichment_daily_cap,
        model=MODEL,
    )


def policy_from(settings: config.Settings) -> FetchPolicy:
    return FetchPolicy(user_agent=settings.user_agent, allowed_hosts=allowed_hosts())


async def run_forever(settings: config.Settings) -> None:
    policy = policy_from(settings)
    enricher = _announced_enricher(settings)
    tailorer = tailorer_from(settings)
    assessor = assessor_from(settings)
    mailer = mail.from_settings(settings)
    async with httpx.AsyncClient() as client:
        while True:
            try:
                with psycopg.connect(settings.database_url, autocommit=True) as conn:
                    sources = due(conn, REGISTRY, now=datetime.now(UTC))
                    if sources:
                        await run_once(
                            conn,
                            client=client,
                            policy=policy,
                            sources=sources,
                            enricher=enricher,
                            tailorer=tailorer,
                            assessor=assessor,
                        )
                    # Alerts, digests and team delivery (compromised.notify), after ingestion.
                    await notify.run(conn, settings, datetime.now(UTC), mailer=mailer)
            except Exception:
                log.exception("pass failed")
            await asyncio.sleep(TICK_SECONDS)


def _announced_enricher(settings: config.Settings) -> Enricher | None:
    enricher = enricher_from(settings)
    if enricher is None:
        log.info("enrichment off: no ANTHROPIC_API_KEY, rules only")
    else:
        log.info("enrichment on", extra={"daily_cap": enricher.daily_cap})
    return enricher


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="compromised.worker")
    parser.add_argument("--once", action="store_true", help="one pass over every source")
    args = parser.parse_args(argv)

    logs.configure()

    settings = config.load()
    if args.once:

        async def once():
            async with httpx.AsyncClient() as client:
                with psycopg.connect(settings.database_url, autocommit=True) as conn:
                    await run_once(
                        conn,
                        client=client,
                        policy=policy_from(settings),
                        enricher=_announced_enricher(settings),
                        tailorer=tailorer_from(settings),
                        assessor=assessor_from(settings),
                    )
                    await notify.run(
                        conn, settings, datetime.now(UTC), mailer=mail.from_settings(settings)
                    )

        asyncio.run(once())
    else:
        asyncio.run(run_forever(settings))


if __name__ == "__main__":
    main()
