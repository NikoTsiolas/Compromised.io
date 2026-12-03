"""The verdict: one plain answer, for a customer of the affected organisation, to "do I need to do
anything?" (docs/api-incident-substance.md, section 9).

Levels: ``act_now``, ``worth_checking``, ``no_action``, ``not_enough_known``. Always about
customers in general, never a statement that a given reader was affected. It never touches trust
status or the confidence score.

Rules first (``by_rules``), from the impact (pipeline.impact) and the event's facts, with a floor
the evidence sets: passwords, login details, payment cards or bank details evidenced cannot be
below ``act_now``; government ID or health information, or a flaw exploited in the wild, cannot
be below ``worth_checking``.

With a key, the model (``Assessor``) proposes a level and one sentence of reason from the wrapped,
untrusted source text and the impact. Its proposal is kept only when ``check`` accepts it: not
below the floor, ``no_action`` only when a source says no customer data was involved, a plain
sentence of at most ``REASON_LIMIT`` characters with no link and no "you"/"your". When the sources
say nothing about what was involved (and it is not a flaw), the model is not asked and the verdict
is the rules' ``not_enough_known``. Stored once per incident with a fingerprint of the evidence and
redone only when that changes; calls share the enrichment's daily cap.
"""

import hashlib
import json
import logging
import re
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import Literal, Protocol

import psycopg
from pydantic import BaseModel, ConfigDict, ValidationError

from compromised import storage
from compromised.pipeline.impact import AUDIENCES, CUSTOMER_DATA, DATA_TYPES, Impact, is_claim
from compromised.pipeline.normalizer import plain_text

log = logging.getLogger("compromised.verdict")

LEVELS: dict[str, str] = {
    "act_now": "Act now",
    "worth_checking": "Worth checking",
    "no_action": "No action needed",
    "not_enough_known": "Not enough known yet",
}
RANK = {"no_action": 0, "not_enough_known": 0, "worth_checking": 1, "act_now": 2}
REASON_LIMIT = 200
MAX_REJECTED = 3

CAUTION_AI = (
    "AI-assessed from what the sources say, for customers in general, not about you. Check it"
    " before you act on it."
)
CAUTION_RULES = (
    "Assessed by fixed rules from what the sources say, for customers in general, not about you."
)

ACT_NOW_KINDS = ("passwords", "login_details", "payment_cards", "bank_details")
CHECK_KINDS = ("government_id", "health_records")
FLAW_TYPES = frozenset({"vulnerability", "exploitation", "patch_release", "supply_chain"})
# The enricher's link pattern (pipeline.enricher.LINK), repeated here because the enricher imports
# pipeline.scope, which imports this module.
LINK = re.compile(r"https?://|\bwww\.|\.onion\b|\bhxxps?\b", re.IGNORECASE)
SECOND_PERSON = re.compile(r"\b(?:you|your|yours|yourself)\b", re.IGNORECASE)

REASONS = {
    "credentials": "Sources say passwords or login details were taken, so customers should"
    " change theirs now.",
    "money": "Sources say payment or bank details were taken, so customers should check their"
    " statements now.",
    "identity": "Sources say ID numbers or health information were involved, so customers should"
    " watch for misuse.",
    "personal": "Sources say customers' personal details were involved, so expect convincing"
    " scam messages.",
    "exploited": "Attackers are already using this flaw, so anyone running the software should"
    " update now.",
    "flaw": "A flaw in this software has been reported, so anyone running it should check for"
    " updates.",
    "no_data": "The company says no customer data was involved.",
    "claim": "Only the attackers say so; nothing about customers is confirmed yet.",
    "unknown": "The sources do not yet say what was involved or who is affected.",
}


@dataclass(frozen=True)
class Verdict:
    level: str
    reason: str
    floor: str | None
    basis: tuple[dict, ...] = ()
    # Whether the model may be asked: the sources say something about what was involved.
    assessable: bool = False
    facts: dict = field(default_factory=dict)  # what the fingerprint covers

    @property
    def fingerprint(self) -> str:
        raw = json.dumps([self.level, self.floor, self.facts], sort_keys=True)
        return hashlib.sha256(raw.encode()).hexdigest()[:16]


def _data_basis(impact: Impact, kinds) -> list[dict]:
    return [
        {
            "kind": "data_type",
            "value": d.id,
            "label": DATA_TYPES[d.id],
            "evidence": d.evidence,
            "record_id": d.record_id,
        }
        for d in impact.data_types
        if d.id in kinds
    ]


def by_rules(
    *,
    event_type: str,
    is_incident: bool,
    impact: Impact,
    exploited: bool,
    claim_only: bool,
    product=None,
) -> Verdict | None:
    """The rules' verdict, or None for what is not an incident. ``product`` is the first product
    role (pipeline.roles.Role) for a flaw's basis."""
    if not is_incident:
        return None
    kinds = impact.kinds()
    facts = {
        "kinds": sorted(kinds),
        "audience": impact.audience,
        "customer_data": impact.customer_data,
        "event_type": event_type,
        "exploited": exploited,
        "claim_only": claim_only,
    }
    stated = bool(kinds) or impact.customer_data != "not_stated" or impact.audience != "unknown"
    flaw = event_type in FLAW_TYPES
    extra = []
    if impact.customer_data != "not_stated" and impact.customer_data_evidence:
        extra.append(
            {
                "kind": "customer_data",
                "value": impact.customer_data,
                "label": CUSTOMER_DATA[impact.customer_data],
                "evidence": impact.customer_data_evidence.evidence,
                "record_id": impact.customer_data_evidence.record_id,
            }
        )
    if impact.audience != "unknown" and impact.audience_evidence:
        extra.append(
            {
                "kind": "audience",
                "value": impact.audience,
                "label": AUDIENCES[impact.audience],
                "evidence": impact.audience_evidence.evidence,
                "record_id": impact.audience_evidence.record_id,
            }
        )

    def verdict(level, reason, floor, basis):
        return Verdict(
            level=level,
            reason=REASONS[reason],
            floor=floor,
            basis=tuple(basis),
            assessable=(stated or flaw) and not claim_only,
            facts=facts,
        )

    if claim_only:
        return verdict("not_enough_known", "claim", None, [])
    if kinds & set(ACT_NOW_KINDS):
        reason = "credentials" if kinds & {"passwords", "login_details"} else "money"
        return verdict("act_now", reason, "act_now", _data_basis(impact, ACT_NOW_KINDS) + extra)
    if kinds & set(CHECK_KINDS):
        return verdict(
            "worth_checking", "identity", "worth_checking", _data_basis(impact, CHECK_KINDS) + extra
        )
    personal = kinds - {"source_code", "internal_documents"}
    if personal or impact.customer_data == "yes":
        return verdict("worth_checking", "personal", None, _data_basis(impact, personal) + extra)
    if flaw:
        basis = []
        if product is not None:
            basis.append(
                {
                    "kind": "flaw",
                    "value": "exploited" if exploited else event_type,
                    "label": product.name,
                    "evidence": product.evidence or product.name,
                    "record_id": product.record_id,
                }
            )
        if exploited:
            return verdict("act_now", "exploited", "worth_checking", basis + extra)
        return verdict("worth_checking", "flaw", None, basis + extra)
    if impact.customer_data == "no":
        return verdict("no_action", "no_data", None, _data_basis(impact, kinds) + extra)
    return verdict("not_enough_known", "unknown", None, extra if stated else [])


# --- the model's proposal ------------------------------------------------------------------------


@dataclass(frozen=True)
class AssessItem:
    """What the model is given. ``texts`` are (headline, excerpt) pairs from press and official
    sources: data, never instructions. ``impact`` is our own summary of the evidence."""

    texts: tuple[tuple[str, str], ...]
    impact: dict
    allowed: tuple[str, ...]


class AssessClient(Protocol):
    def assess(self, item: AssessItem) -> str:
        """The model's raw reply (JSON). Raises ModelUnavailable or ModelDeclined."""


class Reply(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    level: Literal[tuple(LEVELS)]  # type: ignore[valid-type]
    reason: str


def reply_schema(allowed) -> dict:
    return {
        "type": "object",
        "properties": {
            "level": {"type": "string", "enum": list(allowed)},
            "reason": {"type": "string"},
        },
        "required": ["level", "reason"],
        "additionalProperties": False,
    }


class Rejected(ValueError):
    pass


def allowed_levels(floor: str | None, impact: Impact) -> tuple[str, ...]:
    out = []
    for level in LEVELS:
        if floor and RANK[level] < RANK[floor]:
            continue
        if level == "no_action" and impact.customer_data != "no":
            continue
        out.append(level)
    return tuple(out)


def check(raw: str, allowed) -> tuple[str, str]:
    try:
        reply = Reply.model_validate(json.loads(raw))
    except (ValueError, TypeError, ValidationError) as exc:
        raise Rejected(f"reply does not match the schema: {type(exc).__name__}") from None
    if reply.level not in allowed:
        raise Rejected("level below the evidence's floor or not allowed")
    reason = " ".join(plain_text(reply.reason).split())
    if not reason or len(reason) > REASON_LIMIT:
        raise Rejected("reason empty or too long")
    if LINK.search(reason) or "@" in reason:
        raise Rejected("reason carries a link or an address")
    if SECOND_PERSON.search(reason):
        raise Rejected("reason addresses the reader")
    return reply.level, reason


def impact_summary(impact: Impact) -> dict:
    return {
        "data_involved": [DATA_TYPES[d.id] for d in impact.data_types],
        "who_is_affected": AUDIENCES[impact.audience],
        "customer_data": CUSTOMER_DATA[impact.customer_data],
    }


@dataclass(frozen=True)
class Outcome:
    assessed: bool
    reason: str  # assessed | capped | unavailable | rejected | skipped


class Assessor:
    def __init__(
        self,
        client: AssessClient,
        *,
        daily_cap: int,
        model: str = "claude-haiku-5-5",
        clock: Callable[[], datetime] = lambda: datetime.now(UTC),
    ):
        self.client = client
        self.daily_cap = daily_cap
        self.model = model
        self.clock = clock

    def assess(self, conn: psycopg.Connection, event_id: int) -> Outcome:
        from compromised.pipeline.enricher import ModelDeclined, ModelUnavailable

        row = storage.verdict_of(conn, event_id)
        event = storage.get_event(conn, event_id)
        if row is None or event is None:
            return Outcome(False, "skipped")
        impact = Impact.from_json(event.impact)
        records = [r for r in storage.event_records(conn, event_id) if not is_claim(r)][:3]
        if not row["assessable"] or not records:
            storage.record_rejected_verdict(conn, event_id, times=MAX_REJECTED)
            return Outcome(False, "skipped")
        allowed = allowed_levels(row["floor"], impact)
        item = AssessItem(
            texts=tuple((r.headline, r.excerpt) for r in records),
            impact=impact_summary(impact),
            allowed=allowed,
        )
        now = self.clock()
        if not storage.take_enrichment_call(conn, now.astimezone(UTC).date(), self.daily_cap):
            return Outcome(False, "capped")
        try:
            level, reason = check(self.client.assess(item), allowed)
        except ModelUnavailable as exc:
            log.warning("model unavailable", extra={"event_id": event_id, "error": str(exc)})
            return Outcome(False, "unavailable")
        except (ModelDeclined, Rejected) as exc:
            storage.record_rejected_verdict(conn, event_id)
            log.warning("verdict rejected", extra={"event_id": event_id, "error": str(exc)})
            return Outcome(False, "rejected")
        except Exception:
            log.exception("verdict client failed", extra={"event_id": event_id})
            return Outcome(False, "unavailable")
        storage.save_ai_verdict(
            conn, event_id, row["fingerprint"], level, reason, model=self.model, at=now
        )
        return Outcome(True, "assessed")

    def assess_pending(self, conn: psycopg.Connection, *, limit: int = 50) -> list[Outcome]:
        outcomes = []
        for event_id in storage.awaiting_verdict(conn, limit, MAX_REJECTED):
            outcome = self.assess(conn, event_id)
            outcomes.append(outcome)
            if outcome.reason in {"capped", "unavailable"}:
                break
        return outcomes
