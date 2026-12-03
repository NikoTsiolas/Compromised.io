"""General guidance (docs/api-incident-substance.md): reviewed standard steps for the kind of
incident, chosen by rules and, when the model runs, tailored by it.

The steps live as data, one file per situation, in ``data/playbooks/`` (see its README). Every
word a reader sees comes from those files; the only things filled in are two names, the
organisation and the product, taken from the incident's evidenced roles.

Selection is deterministic (``choose``): the playbook from the event type, the data involved and
a few wording signals (``choose_playbook``), then every step of it whose conditions hold, in the
file's order, at most ``MAX_STEPS``. It needs no model and no key.

The model (pipeline.tailor) may only choose among and order those same steps and fill the two
names, each name found word for word in the source it read. Its answer is kept only while the
rules' choice is unchanged (``Choice.fingerprint``); when the incident's evidence changes
materially (another playbook, other steps, other names), the rules' choice shows until the model
tailors it again.
"""

import hashlib
import json
import re
import tomllib
from dataclasses import dataclass
from functools import cache
from importlib import resources

from compromised import catalog
from compromised.pipeline import verdict as verdict_rules
from compromised.pipeline.impact import INTERNAL, PERSONAL, Impact
from compromised.pipeline.normalizer import plain_text

MAX_STEPS = 6
MIN_STEPS = 2
FLAW_TYPES = frozenset({"vulnerability", "exploitation", "patch_release", "supply_chain"})
SLOT_FALLBACK = {"organisation": "the company", "product": "the affected software"}

CAUTION_AI = (
    "AI-assisted general advice for this kind of incident, not from a source. Take it with a"
    " grain of salt and check it before you act on it."
)
CAUTION_RULES = (
    "General advice for this kind of incident, not from a source. Check it before you act on it."
)
CAUTION_DRAFT = "These steps are drafts that Compromised has not yet reviewed."

OUTAGE = re.compile(
    r"\b(?:offline|outages?|disrupt\w*|took down|taken down|DDoS|unavailable|shut down"
    r"|services? down)\b",
    re.IGNORECASE,
)
PHISHING = re.compile(
    r"\b(?:phishing|smishing|vishing|scams?|scammers?|fake (?:texts?|emails?|calls?|websites?)"
    r"|fraudulent (?:texts?|emails?|messages|calls))\b",
    re.IGNORECASE,
)
STEP_FIELDS = ("title", "detail", "why", "effort", "source_url", "source_name")


@dataclass(frozen=True)
class Step:
    id: str
    title: str
    detail: str
    why: str
    effort: str
    source_url: str
    source_name: str
    when: tuple[str, ...] = ()
    unless: tuple[str, ...] = ()


@dataclass(frozen=True)
class Playbook:
    id: str
    title: str
    reviewed: bool
    reviewer: str | None
    steps: tuple[Step, ...]

    def step(self, step_id: str) -> Step | None:
        return next((s for s in self.steps if s.id == step_id), None)


@cache
def playbooks() -> dict[str, Playbook]:
    out = {}
    for f in resources.files("compromised").joinpath("data", "playbooks").iterdir():
        if not f.name.endswith(".toml"):
            continue
        data = tomllib.loads(f.read_text())
        steps = tuple(
            Step(
                id=s["id"],
                when=tuple(s.get("when", ())),
                unless=tuple(s.get("unless", ())),
                **{k: s[k] for k in STEP_FIELDS},
            )
            for s in data["steps"]
        )
        out[data["id"]] = Playbook(
            id=data["id"],
            title=data["title"],
            reviewed=bool(data.get("reviewed", False)),
            reviewer=(data.get("reviewer") or None) if data.get("reviewed") else None,
            steps=steps,
        )
    return out


@dataclass(frozen=True)
class Situation:
    """What selection reads about an incident."""

    event_type: str
    is_incident: bool
    impact: Impact
    category: str = "other"
    exploited: bool = False
    claim_only: bool = False
    victims: tuple[str, ...] = ()
    products: tuple[str, ...] = ()
    vendors: tuple[str, ...] = ()
    organisation: str | None = None  # the organisation the incident is filed under, if strong
    # A flaw is in something ordinary people use (pipeline.verdict.people_use).
    people_use: bool = False
    text: str = ""  # the press and official sources' headlines and excerpts

    def holds(self, condition: str) -> bool:
        kind, _, value = condition.partition(":")
        kinds = self.impact.kinds()
        match kind:
            case "data":
                return bool(kinds & PERSONAL) if value == "personal" else value in kinds
            case "audience":
                return self.impact.audience == value
            case "customer_data":
                return self.impact.customer_data == value
            case "type":
                return self.event_type == value
            case "exploited":
                return self.exploited
            case "has_product":
                return bool(self.products)
            case "has_victim":
                return bool(self.victims)
            case "claim":
                return self.claim_only
        raise ValueError(f"unknown condition {condition!r}")


def choose_playbook(s: Situation) -> str | None:
    """The playbook for an incident, or None for what is not an incident."""
    if not s.is_incident:
        return None
    kinds = s.impact.kinds()
    if "payment_cards" in kinds:
        return "payment-cards"
    if kinds & {"passwords", "login_details"}:
        return "credentials"
    if kinds & PERSONAL:
        return "personal-data"
    if s.event_type in FLAW_TYPES:
        return "software-update" if s.people_use else "workplace-software"
    if s.event_type in {"ransomware", "attacker_claim"} or s.category == "ransomware":
        return "ransomware"
    if PHISHING.search(s.text):
        return "phishing-scam"
    if kinds & INTERNAL or s.impact.customer_data == "no":
        return "internal-only"
    if OUTAGE.search(s.text):
        return "service-outage"
    return "company-attacked"


@dataclass(frozen=True)
class Choice:
    playbook: str
    step_ids: tuple[str, ...]
    organisation: str | None
    product: str | None

    @property
    def fingerprint(self) -> str:
        raw = json.dumps([self.playbook, self.step_ids, self.organisation, self.product])
        return hashlib.sha256(raw.encode()).hexdigest()[:16]


def eligible(playbook: Playbook, s: Situation) -> tuple[Step, ...]:
    """The playbook's steps whose conditions hold, in the file's order."""
    return tuple(
        step
        for step in playbook.steps
        if all(s.holds(c) for c in step.when) and not any(s.holds(c) for c in step.unless)
    )


def choose(s: Situation) -> Choice | None:
    playbook_id = choose_playbook(s)
    if playbook_id is None:
        return None
    steps = eligible(playbooks()[playbook_id], s)[:MAX_STEPS]
    organisation = s.victims[0] if s.victims else s.organisation
    if playbook_id in {"software-update", "workplace-software"} and s.vendors:
        organisation = s.vendors[0]
    product = s.products[0] if s.products else None
    if product is None and s.event_type in FLAW_TYPES and _is_product(s.organisation):
        product = s.organisation
    return Choice(
        playbook=playbook_id,
        step_ids=tuple(step.id for step in steps),
        organisation=organisation,
        product=product,
    )


def _is_product(name: str | None) -> bool:
    """Whether a name is a product in the catalog (WhatsApp), not only a company that makes
    several (Meta): only a product may stand in for one the sources did not name."""
    entry = catalog.load().resolve(name) if name else None
    return bool(entry and entry.vendor)


def fill(text: str, organisation: str | None, product: str | None) -> str:
    return text.replace("{organisation}", organisation or SLOT_FALLBACK["organisation"]).replace(
        "{product}", product or SLOT_FALLBACK["product"]
    )


def render(playbook_id: str, step_ids, organisation: str | None, product: str | None) -> list[dict]:
    """The steps as the API sends them, with the names filled in. Unknown ids are skipped (a
    playbook edited after the choice was stored)."""
    playbook = playbooks()[playbook_id]
    out = []
    for step_id in step_ids:
        step = playbook.step(step_id)
        if step is None:
            continue
        out.append(
            {
                "id": step.id,
                "title": fill(step.title, organisation, product),
                "detail": fill(step.detail, organisation, product),
                "why": fill(step.why, organisation, product),
                "effort": step.effort,
                "source_url": step.source_url,
                "source_name": step.source_name,
            }
        )
    return out


def caution(*, ai_assisted: bool, reviewed: bool) -> str:
    text = CAUTION_AI if ai_assisted else CAUTION_RULES
    return text if reviewed else f"{text} {CAUTION_DRAFT}"


def situation_for(records, facts, impact: Impact, *, is_claim) -> Situation:
    """A ``Situation`` from an event's records, its facts (pipeline.scope.EventFacts) and impact.
    ``is_claim(record)`` tells an attacker's claim, whose words never steer the advice."""
    roles = facts.roles
    text = " ".join(plain_text(f"{r.headline} {r.excerpt}") for r in records if not is_claim(r))
    strong = facts.organization if facts.organization_confidence == "strong" else None
    return Situation(
        event_type=facts.event_type,
        is_incident=facts.is_incident and not facts.commentary,
        impact=impact,
        category=facts.category,
        exploited=verdict_rules.confirmed_exploitation(records),
        claim_only=facts.claim_only,
        people_use=verdict_rules.people_use(roles),
        victims=tuple(v.name for v in roles.victims) if roles else (),
        products=tuple(p.name for p in roles.products) if roles else (),
        vendors=tuple(v.name for v in roles.vendors) if roles else (),
        organisation=strong,
        text=text,
    )
