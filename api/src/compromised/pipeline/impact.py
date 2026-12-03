"""What an incident involved and who it affects, from the sources' own words (no evidence, no value).

Three answers, each with the words and the record behind it:
- ``data_types``: the kinds of information the sources say were taken, exposed or accessed, from
  a fixed vocabulary (``DATA_TYPES``) with plain labels.
- ``audience``: who is affected: customers or users of the service, people whose information it
  held, employees, people who use a flawed product, or the company only (when a source says no
  customer data was involved); ``unknown`` when no source says.
- ``customer_data``: ``yes``, ``no`` (a source says none was involved) or ``not_stated``.

Rules, all deterministic:
- Only incidents (pipeline.roles: not research, announcements, legal or policy news or
  commentary) get values; a non-incident's impact is empty.
- Only press and official sources count. An attacker's claim never supplies impact.
- A term in a sentence that denies it ("vaults and passwords remained safe", "no customer data
  was accessed") is not counted; a denial of customer data is the evidence for ``no``.
- A term in a sentence about what a flaw could do ("could expose customer data", "allows an
  attacker to read passwords") is not counted: it says what might happen, not what did.
- Generic words need company: "names" counts only beside another kind of personal data
  ("names, email addresses"), "addresses" only after "names".

The model (pipeline.enricher) may add kinds of data and an audience the rules missed, each with a
quote that must appear word for word in the item it read (``with_model``). It never removes or
overrides what the rules found.
"""

import re
from dataclasses import asdict, dataclass, field

from compromised.pipeline import classifier
from compromised.pipeline.normalizer import plain_text
from compromised.pipeline.roles import NOT_INCIDENTS

EVIDENCE_LIMIT = 200

DATA_TYPES: dict[str, str] = {
    "passwords": "Passwords",
    "login_details": "Usernames or login details",
    "email_addresses": "Email addresses",
    "names": "Names",
    "phone_numbers": "Phone numbers",
    "postal_addresses": "Home addresses",
    "dates_of_birth": "Dates of birth",
    "payment_cards": "Payment card details",
    "bank_details": "Bank account details",
    "government_id": "Government ID numbers, such as Social Security or passport numbers",
    "health_records": "Health information",
    "source_code": "Source code",
    "internal_documents": "Internal company documents",
    "personal_information": "Personal information (details not stated)",
    "customer_records": "Customer records (details not stated)",
}

PERSONAL = frozenset(
    {
        "passwords",
        "login_details",
        "email_addresses",
        "names",
        "phone_numbers",
        "postal_addresses",
        "dates_of_birth",
        "payment_cards",
        "bank_details",
        "government_id",
        "health_records",
        "personal_information",
        "customer_records",
    }
)
INTERNAL = frozenset({"source_code", "internal_documents"})

AUDIENCES: dict[str, str] = {
    "customers": "Customers or users of the service",
    "individuals": "People whose information it held",
    "employees": "Employees",
    "product_users": "People who use the product",
    "company_only": "The company itself",
    "unknown": "Not stated",
}

CUSTOMER_DATA: dict[str, str] = {
    "yes": "Customer data involved",
    "no": "No customer data, the company says",
    "not_stated": "Not stated",
}

FLAW_TYPES = frozenset({"vulnerability", "exploitation", "patch_release", "supply_chain"})


def _rx(pattern: str) -> re.Pattern[str]:
    return re.compile(pattern, re.IGNORECASE)


# Order matters only for display: the most specific first.
_DATA_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    (
        "passwords",
        _rx(
            r"\bpasswords?(?![- ](?:managers?|management|changes?|resets?|vaults?|protected|polic(?:y|ies)|spray\w*)\b)(?: hash(?:es)?)?\b"
        ),
    ),
    (
        "login_details",
        _rx(
            r"\b(?:login|log-in|sign-in|account) (?:details|credentials|information)\b"
            r"|\bcredentials\b|\busernames\b|\bsession (?:tokens|cookies)\b|\bAPI keys\b"
        ),
    ),
    (
        "email_addresses",
        _rx(
            r"\be-?mail address(?:es)?\b|\b(?:names?,? (?:and )?|customer |user |their )e-?mails\b"
        ),
    ),
    ("names", _rx(r"\b(?:full |customer |first and last |employee |patient )?names\b")),
    ("phone_numbers", _rx(r"\b(?:tele)?phone numbers?\b|\bmobile numbers?\b")),
    (
        "postal_addresses",
        _rx(
            r"\b(?:home|postal|physical|mailing|street) addresses\b|\bnames,? (?:and )?addresses\b"
        ),
    ),
    ("dates_of_birth", _rx(r"\bdates? of birth\b|\bbirth ?dates?\b")),
    (
        "payment_cards",
        _rx(r"\b(?:credit|debit|payment) cards?\b|\bcard (?:numbers|details|data)\b|\bCVVs?\b"),
    ),
    (
        "bank_details",
        _rx(r"\bbank(?:ing)? (?:account|details|information)\w*|\bIBANs?\b|\brouting numbers\b"),
    ),
    (
        "government_id",
        _rx(
            r"\bSocial Security numbers?\b|\bSSNs?\b|\bpassport (?:details|numbers?|data|scans?)\b"
            r"|\bpassports\b|\bdriver'?s?'? licen[cs]e(?:s| numbers?)?\b"
            r"|\bnational (?:ID|identity|insurance) numbers?\b|\bgovernment[- ]issued ID\w*"
            r"|\bID (?:cards|documents|numbers)\b|\btax (?:ID|identification) numbers?\b"
        ),
    ),
    (
        "health_records",
        _rx(
            r"\bmedical (?:info\w*|records?|data|histor\w*)\b|\bhealth (?:info\w*|records?|data)\b"
            r"|\bpatient (?:data|records|information)\b|\bprescriptions?\b"
        ),
    ),
    ("source_code", _rx(r"\bsource[- ]code\b|\bcode repositor(?:y|ies)\b")),
    (
        "internal_documents",
        _rx(
            r"\binternal (?:files|documents|data|communications)\b"
            r"|\bbusiness (?:information|data|documents|records)\b"
            r"|\bconfidential (?:files|documents)\b"
        ),
    ),
    (
        "personal_information",
        _rx(
            r"\bpersonal(?:ly identifiable)?(?: and business)? (?:data|information|info|details)\b|\bPII\b"
        ),
    ),
    (
        "customer_records",
        _rx(
            r"\bcustomer (?:data|records|information|details|database)\b|\buser data\b"
            r"|\buser[- ]uploaded (?:data|files|documents)\b"
        ),
    ),
]

# A sentence that denies the term near it.
_DENIED_AFTER = _rx(
    r"^[^.;]{0,60}?\b(?:(?:were|was|are|is|had|have been|has been) not\b|weren't|wasn't"
    r"|remain(?:ed|s)? (?:safe|secure|untouched|unaffected)|untouched|unaffected|not (?:accessed"
    r"|affected|exposed|compromised|stolen|impacted|involved))"
)
_DENIED_BEFORE = _rx(r"\b(?:no|not|without|nor|never|none of the)\b[^.;,]{0,40}$")
# A sentence about what a flaw could do, not what happened.
_HYPOTHETICAL = _rx(
    r"\b(?:could|would|might|can be|allow(?:s|ed|ing)?|enabl(?:e|es|ing)|lets?|let an?"
    r"|risk(?:s|ing)? (?:of )?exposing)\b"
)

_CUSTOMER_DATA_DENIED = _rx(
    r"\bno (?:customer|client|user|personal) (?:data|information|records|details)\b"
    r"|\b(?:customer|client|user) (?:data|information|records|details)"
    r" (?:was|were) not (?:accessed|affected|exposed|compromised|stolen|impacted|involved)\b"
    r"|\bdid not (?:affect|involve|impact|expose|access) (?:any )?(?:customer|client|user)s?\b"
    r"|\bno evidence (?:that )?(?:any )?(?:customer|client|user) (?:data|information)\b"
)

_AUDIENCE_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    (
        "customers",
        _rx(
            r"\b(?:customers?|clients?|users?|members?|subscribers?|students?|account holders?"
            r"|patients?|passengers?|guests?)'?s?'? (?:data|records|information|details|names"
            r"|e-?mails|e-?mail addresses|accounts|passwords|vaults|travel records|personal)\b"
            r"|\b(?:affected|impacted|notified) (?:customers|clients|users|members|subscribers"
            r"|students|patients)\b"
            r"|\b(?:customers|clients|users|members|subscribers|students|patients)"
            r" (?:were|are|may have been|have been) (?:affected|impacted|exposed|notified)\b"
            r"|\b(?:users|customers|students) reported\b"
        ),
    ),
    (
        "individuals",
        _rx(
            r"\b(?:individuals|people|persons) (?:affected|impacted|whose)\b"
            r"|\b(?:notices|notifications|letters) to (?:\w+ )?(?:individuals|people)\b"
            r"|\b[\d,.]+(?: million| thousand)? (?:people|individuals)\b"
        ),
    ),
    (
        "employees",
        _rx(
            r"\b(?:employee|staff|worker|personnel)s?'? (?:data|records|information|details"
            r"|names|personal)\b|\b(?:current and former|affected|impacted) employees\b"
        ),
    ),
]


@dataclass(frozen=True)
class Evidence:
    evidence: str
    record_id: int | None


@dataclass(frozen=True)
class DataType:
    id: str
    evidence: str
    record_id: int | None
    # The source's own word for it ("passport details"), so what is said names what the source
    # names, not the whole kind; "" when not known (the model's additions, older rows).
    term: str = ""


@dataclass(frozen=True)
class Impact:
    data_types: tuple[DataType, ...] = ()
    audience: str = "unknown"
    audience_evidence: Evidence | None = None
    customer_data: str = "not_stated"
    customer_data_evidence: Evidence | None = None

    def kinds(self) -> frozenset[str]:
        return frozenset(d.id for d in self.data_types)

    def to_json(self) -> dict:
        return asdict(self)

    @classmethod
    def from_json(cls, data: dict | None) -> "Impact":
        if not data:
            return cls()

        def ev(value):
            return Evidence(**value) if value else None

        return cls(
            data_types=tuple(DataType(**d) for d in data.get("data_types", [])),
            audience=data.get("audience", "unknown"),
            audience_evidence=ev(data.get("audience_evidence")),
            customer_data=data.get("customer_data", "not_stated"),
            customer_data_evidence=ev(data.get("customer_data_evidence")),
        )


@dataclass
class _Found:
    data: dict[str, DataType] = field(default_factory=dict)
    audience: dict[str, Evidence] = field(default_factory=dict)
    customer_no: Evidence | None = None


def _sentences(text: str) -> list[str]:
    return [s.strip() for s in re.split(r"(?<=[.!?…])\s+|\s+\|\|\s+|\n+", text) if s.strip()]


def _evidence(sentence: str, start: int, end: int) -> str:
    """The sentence, or the part of it around the match, at most ``EVIDENCE_LIMIT`` characters."""
    if len(sentence) <= EVIDENCE_LIMIT:
        return sentence
    half = (EVIDENCE_LIMIT - (end - start)) // 2
    lo = max(0, start - half)
    hi = min(len(sentence), lo + EVIDENCE_LIMIT)
    lo = max(0, hi - EVIDENCE_LIMIT)
    piece = sentence[lo:hi]
    if lo > 0:
        piece = piece.split(" ", 1)[-1]
    if hi < len(sentence):
        piece = piece.rsplit(" ", 1)[0]
    return piece.strip(" ,;:")


def _denied(sentence: str, start: int, end: int) -> bool:
    return bool(_DENIED_BEFORE.search(sentence[:start]) or _DENIED_AFTER.search(sentence[end:]))


def is_claim(record) -> bool:
    return classifier.source_prior(record.source_id) == "claim" or bool(
        (record.metadata or {}).get("attacker_claim")
    )


def describes_a_flaw(record) -> bool:
    """A catalog or advisory entry describes a weakness ("Use of Hard-coded Credentials",
    "Cleartext Storage of Passwords"), never data that was taken: its words are not read for
    what was involved."""
    return classifier.source_prior(record.source_id) in {"exploited", "advisory"}


def _read(found: _Found, sentence: str, record_id: int | None) -> None:
    if m := _CUSTOMER_DATA_DENIED.search(sentence):
        found.customer_no = found.customer_no or Evidence(
            _evidence(sentence, m.start(), m.end()), record_id
        )
    if _HYPOTHETICAL.search(sentence):
        return
    hits: dict[str, re.Match] = {}
    for kind, pattern in _DATA_PATTERNS:
        for m in pattern.finditer(sentence):
            if not _denied(sentence, m.start(), m.end()):
                hits.setdefault(kind, m)
                break
    personal_company = set(hits) & (PERSONAL - {"names", "personal_information"})
    if (
        "names" in hits
        and not personal_company
        and not re.match(
            r"(?i)(?:full|customer|first and last|employee|patient) ", hits["names"].group(0)
        )
    ):
        del hits["names"]
    for kind, m in hits.items():
        if kind not in found.data:
            found.data[kind] = DataType(
                kind, _evidence(sentence, m.start(), m.end()), record_id, m.group(0).casefold()
            )
    for audience, pattern in _AUDIENCE_PATTERNS:
        m = pattern.search(sentence)
        if m and not _denied(sentence, m.start(), m.end()) and audience not in found.audience:
            found.audience[audience] = Evidence(_evidence(sentence, m.start(), m.end()), record_id)


def extract(records, *, event_type: str, products=()) -> Impact:
    """The impact of an event from its records (earliest first), its type and its product roles
    (pipeline.roles.Role, each with its own evidence)."""
    if event_type in NOT_INCIDENTS:
        return Impact()
    found = _Found()
    for record in records:
        if is_claim(record) or describes_a_flaw(record):
            continue
        parts = (plain_text(record.headline), plain_text(record.excerpt))
        for sentence in (s for part in parts for s in _sentences(part)):
            _read(found, sentence, record.record_id)
    generic = {"personal_information", "customer_records"}
    if set(found.data) & (PERSONAL - generic):
        # Specific kinds say more than "personal information" or "customer records".
        found.data = {k: v for k, v in found.data.items() if k not in generic}
    data = tuple(found.data[k] for k, _ in _DATA_PATTERNS if k in found.data)
    if found.customer_no is not None:
        # A source says no customer data was involved: anything that is not the company's own
        # (source code, internal files) is left out rather than contradict it.
        data = tuple(d for d in data if d.id in INTERNAL or d.id in {"login_details"})
    audience, audience_evidence = "unknown", None
    for name in ("customers", "individuals", "employees"):
        if name in found.audience and not (name == "customers" and found.customer_no):
            audience, audience_evidence = name, found.audience[name]
            break
    if audience == "unknown" and found.customer_no is not None:
        audience, audience_evidence = "company_only", found.customer_no
    if audience == "unknown" and event_type in FLAW_TYPES and products:
        first = products[0]
        audience, audience_evidence = (
            "product_users",
            Evidence((first.evidence or first.name)[:EVIDENCE_LIMIT], first.record_id),
        )
    customer_data, customer_evidence = "not_stated", None
    if found.customer_no is not None:
        customer_data, customer_evidence = "no", found.customer_no
    elif audience == "customers":
        customer_data, customer_evidence = "yes", audience_evidence
    elif "customer_records" in found.data:
        d = found.data["customer_records"]
        customer_data, customer_evidence = "yes", Evidence(d.evidence, d.record_id)
    return Impact(
        data_types=data,
        audience=audience,
        audience_evidence=audience_evidence,
        customer_data=customer_data,
        customer_data_evidence=customer_evidence,
    )


def with_model(impact: Impact, ai: dict | None, records) -> Impact:
    """Add what the model found (``ai``: the stored ``ai_impact``) that the rules did not, each
    only with a quote found word for word in the records' text. Rules always win."""
    if not ai or not records:
        return impact
    lead = next((r for r in records if not is_claim(r)), None)
    if lead is None or lead.record_id != ai.get("record_id"):
        return impact
    text = " ".join(plain_text(f"{lead.headline} {lead.excerpt}").casefold().split())

    def quoted(quote) -> str | None:
        quote = " ".join(plain_text(quote or "").split())
        if quote and quote.casefold() in text and len(quote) <= EVIDENCE_LIMIT:
            return quote
        return None

    data = list(impact.data_types)
    have = impact.kinds()
    for item in ai.get("data_types") or []:
        kind, quote = item.get("id"), quoted(item.get("quote"))
        if kind in DATA_TYPES and kind not in have and quote:
            data.append(DataType(kind, quote, lead.record_id))
            have |= {kind}
    audience, audience_evidence = impact.audience, impact.audience_evidence
    proposed = ai.get("audience") or {}
    allowed = {"customers", "individuals", "employees"}
    quote = quoted(proposed.get("quote")) if proposed.get("value") in allowed else None
    if audience == "unknown" and quote:
        audience, audience_evidence = proposed["value"], Evidence(quote, lead.record_id)
    customer_data, customer_evidence = impact.customer_data, impact.customer_data_evidence
    if customer_data == "not_stated" and audience == "customers":
        customer_data, customer_evidence = "yes", audience_evidence
    order = {k: i for i, k in enumerate(DATA_TYPES)}
    return Impact(
        data_types=tuple(sorted(data, key=lambda d: order[d.id])),
        audience=audience,
        audience_evidence=audience_evidence,
        customer_data=customer_data,
        customer_data_evidence=customer_evidence,
    )
