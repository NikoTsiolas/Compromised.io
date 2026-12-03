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
from dataclasses import dataclass, field, replace
from datetime import UTC, datetime
from typing import Literal, Protocol

import psycopg
from pydantic import BaseModel, ConfigDict, ValidationError

from compromised import catalog, storage
from compromised import verdicts as verdict_store
from compromised.pipeline import classifier
from compromised.pipeline.impact import AUDIENCES, CUSTOMER_DATA, DATA_TYPES, Impact, is_claim
from compromised.pipeline.normalizer import plain_text

log = logging.getLogger("compromised.verdict")

# One order for the levels in both halves of version 1 (compromised.config.VERDICT_LEVELS and
# compromised.verdicts): most urgent first, and "Not enough known yet" before "No action needed"
# because it may still become something.
LEVELS: dict[str, str] = {
    "act_now": "Act now",
    "worth_checking": "Worth checking",
    "not_enough_known": "Not enough known yet",
    "no_action": "No action needed",
}
RANK = verdict_store.RANK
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

# Words that say attackers are using a flaw. "Zero-day" alone is not one: the press uses it for
# any flaw without a fix.
EXPLOITED_WORDS = re.compile(
    r"\bexploited\b|\bexploiting\b|\b(?:hackers|attackers|threat actors|criminals|gangs?)"
    r" (?:actively )?exploit\b|\bunder (?:active )?exploitation\b|\bactively attacked\b"
    r"|\bin the wild\b|\bused in (?:attacks|the wild)\b",
    re.IGNORECASE,
)
# Words in the same sentence that make it a suspicion, a possibility or a denial.
HEDGED = re.compile(
    r"\b(?:suspect\w*|may|might|could|possibl[ey]|potential(?:ly)?|likely|allegedly|believed"
    r"|appears?|if|whether|unconfirmed|unclear|no evidence|not aware|no signs?|not (?:been |yet )?"
    r"(?:exploited|used))\b",
    re.IGNORECASE,
)
_SENTENCE = re.compile(r"(?<=[.!?])\s+|\n+")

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
    "exploited_workplace": "Attackers are already using this flaw in software that businesses"
    " run, so IT teams who run it should update it; most people have nothing to do.",
    "flaw": "A flaw in this software has been reported, so anyone running it should check for"
    " updates.",
    "no_fix": "Sources say there is no fix for this flaw yet, so anyone running the software should"
    " follow the maker's advice and watch for an update.",
    "no_fix_workplace": "Sources say there is no fix yet for this flaw in software that"
    " businesses run, so IT teams who run it should follow the maker's advice and limit access"
    " until there is.",
    "flaw_workplace": "A flaw has been reported in software that businesses run, so IT teams who"
    " run it should check for updates; most people have nothing to do.",
    "suspected": "Sources say the maker suspects this flaw may have been used in attacks, which is"
    " not confirmed; anyone with the software should update it.",
    "tampered": "Sources say copies of this software were tampered with to carry harmful code, so"
    " anyone who installed it recently should check.",
    "blocked": "Sources say the tampered releases were blocked before they went live, so no one"
    " could install them.",
    "hosted": "Sources say the flaw was in a service its maker runs, so the maker fixes it on its"
    " side; customers should watch for its notice.",
    "unnamed_flaw": "The sources do not name the affected software clearly enough to say who"
    " should act.",
    "no_data": "The company says no customer data was involved.",
    "claim": "Only the attackers say so; nothing about customers is confirmed yet.",
    "unknown": "The sources do not yet say what was involved or who is affected.",
}


def confirmed_exploitation(records) -> bool:
    """Whether a source confirms attackers are using the flaw: a catalog of exploited flaws
    (CISA's), a structured "exploited" field, or a press or official sentence that says so with
    no suspicion, possibility or denial in it ("it suspects may have been exploited" is not).
    An attacker's claim never confirms anything."""
    for record in records:
        prior = classifier.source_prior(record.source_id)
        if prior == "claim":
            continue
        if prior == "exploited" or (record.metadata or {}).get("exploited") is True:
            return True
        for part in (record.headline, record.excerpt):
            for sentence in _SENTENCE.split(plain_text(part or "")):
                if EXPLOITED_WORDS.search(sentence) and not HEDGED.search(sentence):
                    return True
    return False


SUSPECTED_WORDS = re.compile(
    r"\bsuspect\w*\b[^.]{0,80}\b(?:exploit\w*|used|use|attacks?)\b"
    r"|\b(?:may|might|could) have been (?:exploited|used in attacks)\b",
    re.IGNORECASE,
)


def suspected_exploitation(records) -> bool:
    """A source says exploitation is suspected or possible ("it suspects may have been
    exploited", "Suspected of Use in Scams"), not confirmed."""
    return any(
        SUSPECTED_WORDS.search(plain_text(f"{r.headline}. {r.excerpt}"))
        for r in records
        if classifier.source_prior(r.source_id) != "claim"
    )


def catalogued(records) -> bool:
    """A catalog of exploited flaws (CISA's) lists one of the incident's flaws."""
    return any(classifier.source_prior(r.source_id) == "exploited" for r in records)


def people_use(roles) -> bool:
    """Whether a flaw is in something ordinary people use and update themselves: a product role
    on the catalog's "people use" list (compromised.catalog), matched by its key or by a catalog
    name inside it ("Office Outlook"); with no product named ("Multiple Products"), a vendor on
    that list. Anything the catalog does not know is not."""
    cat = catalog.load()

    def listed(role) -> bool:
        entry = cat.by_key(role.key) if role.key else None
        if entry is None:
            entry = cat.first_in(role.name)
        return bool(entry and entry.people_use)

    if roles is None:
        return False
    if roles.products:
        return any(listed(p) for p in roles.products)
    return any(listed(v) for v in roles.vendors)


@dataclass(frozen=True)
class Verdict:
    level: str
    reason: str
    floor: str | None
    # The highest level the model may propose; None means no limit.
    ceiling: str | None = None
    basis: tuple[dict, ...] = ()
    # Whether the model may be asked: the sources say something about what was involved.
    assessable: bool = False
    facts: dict = field(default_factory=dict)  # what the fingerprint covers

    @property
    def fingerprint(self) -> str:
        raw = json.dumps([self.level, self.floor, self.facts], sort_keys=True)
        return hashlib.sha256(raw.encode()).hexdigest()[:16]


UNCOUNTABLE = ("data", "info", "information", "code")


def _verb(named: str) -> str:
    return "was" if " and " not in named and named.endswith(UNCOUNTABLE) else "were"


def _named_data(impact: Impact, kinds) -> str:
    terms = []
    for d in impact.data_types:
        if d.id in kinds and d.term and d.term not in terms:
            terms.append(d.term)
    if not terms:
        return ""
    return terms[0] if len(terms) == 1 else ", ".join(terms[:-1]) + " and " + terms[-1]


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
    people_use: bool = False,
    suspected: bool = False,
    catalogued: bool = False,
    named: bool = True,
    hosted: bool = False,
    blocked: bool = False,
    no_fix: bool = False,
) -> Verdict | None:
    """The rules' verdict, or None for what is not an incident. ``product`` is the first product
    role (pipeline.roles.Role) for a flaw's basis. ``exploited`` is confirmed exploitation
    (``confirmed_exploitation``) and ``people_use`` whether the flaw is in something ordinary
    people use (``people_use``): only both together make a flaw Act now."""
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
        "people_use": people_use,
        "suspected": suspected,
        "catalogued": catalogued,
        "named": named,
        "hosted": hosted,
        "blocked": blocked,
        "no_fix": no_fix,
    }
    stated = bool(kinds) or impact.customer_data != "not_stated" or impact.audience != "unknown"
    # A flaw CISA lists as exploited is judged as a flaw even inside a breach story (#57).
    flaw = event_type in FLAW_TYPES - {"supply_chain"} or (catalogued and not kinds)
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

    def verdict(level, reason, floor, basis, ceiling=None):
        return Verdict(
            level=level,
            reason=REASONS[reason],
            floor=floor,
            ceiling=ceiling,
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
        named = _named_data(impact, CHECK_KINDS)
        found = verdict(
            "worth_checking", "identity", "worth_checking", _data_basis(impact, CHECK_KINDS) + extra
        )
        if named:
            # Name what the sources name ("passport details"), not the whole kind.
            found = replace(
                found,
                reason=f"Sources say {named} {_verb(named)} involved, so customers should watch"
                " for misuse.",
            )
        return found
    personal = kinds - {"source_code", "internal_documents"}
    if personal or impact.customer_data == "yes":
        found = verdict("worth_checking", "personal", None, _data_basis(impact, personal) + extra)
        named = _named_data(impact, personal)
        if named and impact.audience != "customers":
            # Say what the sources say was involved ("business information and email
            # addresses"), not "customers' personal details" when no source says customers.
            found = replace(
                found,
                reason=f"Sources say {named} {_verb(named)} involved, so expect convincing"
                " scam messages.",
            )
        return found
    if event_type == "supply_chain":
        if blocked:
            return verdict("no_action", "blocked", None, extra)
        return verdict("worth_checking", "tampered", None, extra)
    if flaw and hosted and not catalogued:
        return verdict("worth_checking", "hosted", None, extra)
    if flaw and not named:
        # Which software is not clear from the sources: claim nothing, name nothing.
        return verdict("not_enough_known", "unnamed_flaw", None, [])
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
        if not people_use:
            # Software businesses run: for their IT teams, never Act now for a reader.
            if exploited:
                return verdict(
                    "worth_checking",
                    "exploited_workplace",
                    "worth_checking",
                    basis + extra,
                    ceiling="worth_checking",
                )
            return verdict(
                "worth_checking",
                "no_fix_workplace" if no_fix else "flaw_workplace",
                None,
                basis + extra,
                ceiling="worth_checking",
            )
        if exploited:
            return verdict("act_now", "exploited", "worth_checking", basis + extra)
        if suspected:
            return verdict("worth_checking", "suspected", None, basis + extra)
        return verdict("worth_checking", "no_fix" if no_fix else "flaw", None, basis + extra)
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


def allowed_levels(
    floor: str | None, impact: Impact, ceiling: str | None = None
) -> tuple[str, ...]:
    out = []
    for level in LEVELS:
        if floor and RANK[level] < RANK[floor]:
            continue
        if ceiling and RANK[level] > RANK[ceiling]:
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
        allowed = allowed_levels(row["floor"], impact, row.get("ceiling"))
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
