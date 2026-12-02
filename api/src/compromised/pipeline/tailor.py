"""Tailoring general guidance with the model (docs/api-incident-substance.md), when a key is set.

What the model sees: the incident's earliest press or official headline and excerpt, wrapped and
marked as untrusted data, and the ids and titles of the playbook steps the rules chose (trusted,
from ``data/playbooks``). Nothing else.

What it may return (``Reply``, validated): an ordered choice among those step ids, and the names
of the organisation and the product as the item writes them. It cannot write advice: the reply
holds ids and names only, every id must be one it was offered, and each name must appear word for
word in the item and not be a threat actor, reporter or agency. A reply that breaks any rule is
refused whole and the rules' choice stays.

Once per incident: the tailoring is stored with the fingerprint of the rules' choice it was made
for (pipeline.guidance.Choice.fingerprint) and is shown only while that choice is unchanged. It
is redone only when the incident's evidence changes materially. Calls count against the same
daily cap as enrichment (``ENRICHMENT_DAILY_CAP``); with no key, nothing here runs and the rules'
choice is shown, labelled as not AI-assisted.
"""

import json
import logging
import re
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Annotated, Protocol

import psycopg
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, ValidationError

from compromised import catalog, storage
from compromised.pipeline import guidance
from compromised.pipeline.enricher import LINK, ModelDeclined, ModelUnavailable
from compromised.pipeline.impact import is_claim
from compromised.pipeline.normalizer import plain_text

log = logging.getLogger("compromised.tailor")

MAX_REJECTED = 3
NAME_LIMIT = 80


@dataclass(frozen=True)
class TailorItem:
    """Everything the model is given. ``headline`` and ``excerpt`` are feed text: data, never
    instructions. ``steps`` are (id, title) pairs from the playbook files."""

    headline: str
    excerpt: str
    playbook: str
    steps: tuple[tuple[str, str], ...]


class TailorClient(Protocol):
    def tailor(self, item: TailorItem) -> str:
        """The model's raw reply (JSON text). Raises ModelUnavailable or ModelDeclined."""


Name = Annotated[str, StringConstraints(strip_whitespace=True, max_length=NAME_LIMIT)]


class Reply(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    step_ids: list[Annotated[str, StringConstraints(max_length=60)]] = Field(max_length=12)
    organisation: Name | None
    product: Name | None


def reply_schema(step_ids) -> dict:
    nullable = {"anyOf": [{"type": "string"}, {"type": "null"}]}
    return {
        "type": "object",
        "properties": {
            "step_ids": {"type": "array", "items": {"type": "string", "enum": list(step_ids)}},
            "organisation": nullable,
            "product": nullable,
        },
        "required": ["step_ids", "organisation", "product"],
        "additionalProperties": False,
    }


@dataclass(frozen=True)
class Tailored:
    step_ids: tuple[str, ...]
    organisation: str | None
    product: str | None


class Rejected(ValueError):
    pass


def _comparable(text: str) -> str:
    return " ".join(plain_text(text).casefold().split())


def _named(name: str | None, source_text: str) -> str | None:
    name = plain_text(name or "")
    if not name or LINK.search(name) or "@" in name or catalog.load().is_not_organization(name):
        return None
    pattern = rf"(?<!\w){re.escape(_comparable(name))}(?!\w)"
    return name if re.search(pattern, source_text) else None


def check(raw: str, item: TailorItem) -> Tailored:
    try:
        reply = Reply.model_validate(json.loads(raw))
    except (ValueError, TypeError, ValidationError) as exc:
        raise Rejected(f"reply does not match the schema: {type(exc).__name__}") from None
    offered = [step_id for step_id, _ in item.steps]
    chosen = reply.step_ids
    if len(set(chosen)) != len(chosen):
        raise Rejected("a step was repeated")
    if any(step_id not in offered for step_id in chosen):
        raise Rejected("a step was not one offered")
    if len(chosen) < min(guidance.MIN_STEPS, len(offered)):
        raise Rejected("too few steps")
    source_text = _comparable(f"{item.headline} {item.excerpt}")
    return Tailored(
        step_ids=tuple(chosen),
        organisation=_named(reply.organisation, source_text),
        product=_named(reply.product, source_text),
    )


@dataclass(frozen=True)
class Outcome:
    tailored: bool
    reason: str  # tailored | capped | unavailable | rejected | skipped


class Tailorer:
    def __init__(
        self,
        client: TailorClient,
        *,
        daily_cap: int,
        model: str = "claude-haiku-5-5",
        clock: Callable[[], datetime] = lambda: datetime.now(UTC),
    ):
        self.client = client
        self.daily_cap = daily_cap
        self.model = model
        self.clock = clock

    def tailor(self, conn: psycopg.Connection, event_id: int) -> Outcome:
        row = storage.guidance_of(conn, event_id)
        records = storage.event_records(conn, event_id)
        lead = next((r for r in records if not is_claim(r)), None)
        if row is None or lead is None:
            # Nothing to tailor, or only an attacker's words to read: the rules' choice stays.
            if row is not None:
                for _ in range(MAX_REJECTED):
                    storage.record_rejected_tailoring(conn, event_id)
            return Outcome(False, "skipped")
        playbook = guidance.playbooks()[row["playbook"]]
        steps = tuple(
            (s.id, guidance.fill(s.title, row["organisation"], row["product"]))
            for s in (playbook.step(i) for i in row["step_ids"])
            if s is not None
        )
        item = TailorItem(lead.headline, lead.excerpt, playbook.title, steps)
        now = self.clock()
        if not storage.take_enrichment_call(conn, now.astimezone(UTC).date(), self.daily_cap):
            return Outcome(False, "capped")
        try:
            tailored = check(self.client.tailor(item), item)
        except ModelUnavailable as exc:
            log.warning("model unavailable", extra={"event_id": event_id, "error": str(exc)})
            return Outcome(False, "unavailable")
        except (ModelDeclined, Rejected) as exc:
            storage.record_rejected_tailoring(conn, event_id)
            log.warning("tailoring rejected", extra={"event_id": event_id, "error": str(exc)})
            return Outcome(False, "rejected")
        except Exception:
            log.exception("tailoring client failed", extra={"event_id": event_id})
            return Outcome(False, "unavailable")
        storage.save_tailoring(
            conn, event_id, row["fingerprint"], tailored, model=self.model, at=now
        )
        return Outcome(True, "tailored")

    def tailor_pending(self, conn: psycopg.Connection, *, limit: int = 50) -> list[Outcome]:
        outcomes = []
        for event_id in storage.awaiting_tailoring(conn, limit, MAX_REJECTED):
            outcome = self.tailor(conn, event_id)
            outcomes.append(outcome)
            if outcome.reason in {"capped", "unavailable"}:
                break
        return outcomes
