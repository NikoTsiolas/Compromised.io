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
    # "action": something to do; "note": something to know or not to do ("Wait for ... to say",
    # "Do not look for the stolen files"), which a page shows without a tick box.
    kind: str = "action"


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
                kind=_kind(s.get("kind", "action"), data["id"], s["id"]),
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
    # A catalog of exploited flaws (CISA's) lists the incident's flaw, whatever its type.
    catalogued: bool = False
    # The incident's organisation, or the victim's, is in the US, or the data named exists only
    # there (Social Security numbers): only then are US-only steps shown.
    us: bool = False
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
            case "mobile_app":
                return (
                    bool(self.products)
                    and bool(MOBILE.search(self.text))
                    and not (PLATFORM_NAMES.fullmatch(self.products[0]))
                )
            case "no_fix":
                return bool(NO_FIX.search(self.text))
            case "us":
                return self.us
            case "password_manager":
                return bool(PASSWORD_MANAGER.search(self.text))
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
    if s.event_type == "supply_chain":
        return "tampered-software"
    if s.event_type in FLAW_TYPES and not s.catalogued and HOSTED.search(s.text):
        return "hosted-service"
    if s.event_type in FLAW_TYPES or s.catalogued:
        if not (s.products or s.vendors or _is_product(s.organisation)):
            return "flaw-not-named"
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


# "its Android app", "on iOS": the product is an app on a phone platform.
MOBILE = re.compile(r"\b(?:Android|iOS|iPhone|iPad|iPadOS)\b")
PLATFORM_NAMES = re.compile(r"(?i)android|ios|ipados|iphone|ipad|windows|macos|linux|chromeos")
# Sources saying no fix exists yet (#34: "Unpatched Cacti Zero-Day").
NO_FIX = re.compile(
    r"(?i)\bunpatched\b|\bno (?:patch|fix|update)\b|\bnot yet (?:been )?(?:patched|fixed)\b"
    r"|\bwithout a (?:patch|fix)\b|\byet to (?:be )?(?:patched|fixed)\b|\byet to release a (?:patch|fix)"
)
# The organisation hit is a password manager (#8: "pCloud confirms password manager hack").
PASSWORD_MANAGER = re.compile(r"(?i)\bpassword manager\b")
# The flaw is in a service its maker runs for customers, fixed on the maker's side (#44 Hex.pm's
# "production servers" of "the package registry", #63 GL.iNet's "remote management service").
HOSTED = re.compile(
    r"(?i)\bproduction servers\b|\b(?:remote[- ]management|cloud|hosted|online) service\b"
    r"|\bpackage registry\b|\bmaintains the service\b|\bon its (?:own )?(?:side|servers)\b"
)
US_ONLY_DATA = re.compile(r"(?i)\bsocial security numbers?\b|\bSSNs?\b")


def _is_product(name: str | None) -> bool:
    """Whether a name is a product in the catalog (WhatsApp), not only a company that makes
    several (Meta): only a product may stand in for one the sources did not name."""
    entry = catalog.load().resolve(name) if name else None
    return bool(entry and entry.vendor)


def fill(text: str, organisation: str | None, product: str | None) -> str:
    return text.replace("{organisation}", organisation or SLOT_FALLBACK["organisation"]).replace(
        "{product}", product or SLOT_FALLBACK["product"]
    )


def _kind(value: str, playbook_id: str, step_id: str) -> str:
    if value not in {"action", "note"}:
        raise ValueError(f"step {playbook_id}/{step_id}: kind must be action or note")
    return value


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
                "kind": step.kind,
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
        catalogued=verdict_rules.catalogued(records),
        us=country_of(records, facts) == "US" or bool(US_ONLY_DATA.search(text)),
        victims=tuple(v.name for v in roles.victims) if roles else (),
        products=tuple(p.name for p in roles.products) if roles else (),
        vendors=tuple(v.name for v in roles.vendors) if roles else (),
        organisation=strong,
        text=text,
    )


def country_of(records, facts) -> str | None:
    """Where the incident's organisation is based, when the catalog or a structured field says
    so: the victim's catalog entry, the organisation's, or a claim's country field."""
    cat = catalog.load()
    keys = [v.key for v in (facts.roles.victims if facts.roles else ()) if v.key]
    keys.append(facts.organization_key)
    for key in keys:
        entry = cat.by_key(key) if key else None
        if entry and entry.country:
            return entry.country
    for record in records:
        country = (record.metadata or {}).get("country")
        if isinstance(country, str) and len(country) == 2:
            return country.upper()
    return None
