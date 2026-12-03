"""Roles and event types (#22): who was affected, what was involved, who said so, and what kind of
event a report is, each with the evidence that supports it.

Roles, stored per incident with the source record and the words or structured field behind them
(no evidence, no role):
- victim: the organisation actually affected. Only wording or structure that says it was
  breached, attacked, hit, hacked, leaked from, compromised, took systems offline after an
  intrusion, said it was a victim, and the like, bound to that organisation as the object, makes
  a victim. Being named is never enough. The common inversions make a reporter or vendor
  instead: "<X> links / warns / finds / tracks / shows / unveils / patches ...".
- product: the software or service involved (a structured product field, a catalog product, or
  a product named as the thing compromised: "Q-Dir and DesktopOK Windows utilities compromised").
- vendor: who maintains the product (a structured vendor field, the catalog's vendor of a named
  product, or the subject of "<X> patches / fixes / unveils / launches ...").
- reporter: who discovered or described it ("according to Okta's Threat Intelligence team",
  "tracked by GreyNoise", "Accenture says ..."); not the publisher of the record.

Victim names are checked before they are kept (``_valid_victim``): never a country, region,
reporter, agency or threat actor; never a generic description ("Second Norwegian Energy
Company", "10 Organizations"); in a headline written in title case, a name the catalog, the
publisher's tags or the excerpt does not also give is not trusted.

Event types (``EVENT_TYPES``): breach, ransomware, attacker_claim, attack, supply_chain,
vulnerability, exploitation, patch_release are incidents; research, announcement, legal_policy
and commentary are not (``NOT_INCIDENTS``). Victims are kept only for incidents. The topic
(``classifier.CATEGORIES``) stays as it was and is a separate fact.

Everything here reads one record's own headline, excerpt and metadata; ``for_event`` combines an
event's records. The enricher's proposed victim is held to the same check through
``victim_evidence`` (#22, pipeline.enricher).
"""

import re
from dataclasses import dataclass, field, replace

from compromised import catalog
from compromised.pipeline import claims, classifier, extractor, shared_terms
from compromised.records import Role, SourceRecord

EVENT_TYPES: dict[str, str] = {
    "breach": "Breach",
    "ransomware": "Ransomware attack",
    "attacker_claim": "Attacker claim",
    "attack": "Cyberattack",
    "supply_chain": "Supply-chain compromise",
    "vulnerability": "Vulnerability disclosure",
    "exploitation": "Exploitation in the wild",
    "patch_release": "Patch release",
    "research": "Research",
    "announcement": "Announcement",
    "legal_policy": "Legal or policy news",
    "commentary": "Commentary",
    "other": "Other incident",
}
NOT_INCIDENTS = frozenset({"research", "announcement", "legal_policy", "commentary"})
INCIDENT_TYPES = frozenset(EVENT_TYPES) - NOT_INCIDENTS
ROLE_NAMES = ("victim", "product", "vendor", "reporter")


@dataclass(frozen=True)
class Found:
    """Roles and event type of one record or one event."""

    event_type: str
    victims: tuple[Role, ...] = ()
    products: tuple[Role, ...] = ()
    vendors: tuple[Role, ...] = ()
    reporters: tuple[Role, ...] = ()
    is_incident: bool = field(init=False)

    def __post_init__(self):
        object.__setattr__(self, "is_incident", self.event_type not in NOT_INCIDENTS)

    def all(self) -> tuple[Role, ...]:
        return self.victims + self.products + self.vendors + self.reporters


# --- names ------------------------------------------------------------------------------------

# One word of a name: capitalised or a number ("Boston", "1Password", "U.S."), or a lower-case
# brand with a capital inside or a domain ("pCloud", "eMudhra", "watchTowr", "hex.pm").
_WORD = r"(?:[A-Z0-9][\w.&'’-]*|[a-z]+[A-Z][\w.&'’-]*|[a-z][\w-]*\.(?:[a-z]{2,6})\b)"
# A name: words, joined by "of", "for", "and" or "&" only between capitalised words.
NAME = rf"{_WORD}(?:\s+(?:(?:of|for|de|du|and|&)\s+)?{_WORD}){{0,6}}"
_CAP = re.compile(_WORD)

# Words that describe rather than name. A candidate made only of these (with numbers, countries
# and nationality words) names no organisation.
# Words that may open a description without being part of a name.
LEADING = frozenset(
    [
        "a",
        "an",
        "the",
        "new",
        "second",
        "third",
        "first",
        "another",
        "latest",
        "major",
        "massive",
        "huge",
        "recent",
        "alleged",
        "suspected",
        "potential",
        "possible",
        "reported",
        "several",
        "some",
        "many",
        "multiple",
        "top",
        "popular",
        "critical",
        "unpatched",
        "severe",
        "high-severity",
    ]
)
GENERIC = LEADING | frozenset(
    [
        "company",
        "companies",
        "firm",
        "firms",
        "organization",
        "organizations",
        "organisation",
        "organisations",
        "operator",
        "operators",
        "provider",
        "providers",
        "vendor",
        "vendors",
        "agency",
        "agencies",
        "bank",
        "banks",
        "hospital",
        "hospitals",
        "school",
        "schools",
        "university",
        "universities",
        "retailer",
        "retailers",
        "energy",
        "water",
        "utility",
        "utilities",
        "plant",
        "plants",
        "government",
        "governments",
        "city",
        "county",
        "state",
        "council",
        "ministry",
        "department",
        "platform",
        "platforms",
        "server",
        "servers",
        "system",
        "systems",
        "network",
        "networks",
        "app",
        "apps",
        "application",
        "applications",
        "service",
        "services",
        "data",
        "customer",
        "customers",
        "user",
        "users",
        "client",
        "clients",
        "cloud",
        "site",
        "sites",
        "website",
        "websites",
        "account",
        "accounts",
        "infrastructure",
        "critical",
        "manager",
        "managers",
        "password",
        "passwords",
        "package",
        "packages",
        "registry",
        "repositories",
        "repository",
        "management",
        "security",
        "team",
        "teams",
        "researcher",
        "researchers",
        "group",
        "groups",
        "actor",
        "actors",
        "intermediate",
        "ca",
        "certificate",
        "certificates",
        "key",
        "keys",
        "business",
        "businesses",
        "industry",
        "sector",
        "sectors",
        "maker",
        "makers",
        "giant",
        "giants",
        "startup",
        "startups",
        "exchange",
        "exchanges",
        "developer",
        "developers",
        "hackers",
        "attackers",
        "cybercriminals",
        "criminals",
        "gang",
        "gangs",
        "operators",
        "victims",
        "victim",
        "office",
        "offices",
        "store",
        "stores",
        "software",
        "tool",
        "tools",
        "device",
        "devices",
        "cybersecurity",
        "cyber",
    ]
)
DEMONYMS = frozenset(
    [
        "american",
        "british",
        "english",
        "french",
        "german",
        "japanese",
        "chinese",
        "russian",
        "iranian",
        "korean",
        "north",
        "south",
        "australian",
        "canadian",
        "indian",
        "israeli",
        "italian",
        "spanish",
        "dutch",
        "brazilian",
        "european",
        "swiss",
        "swedish",
        "danish",
        "finnish",
        "norwegian",
        "polish",
        "ukrainian",
        "taiwanese",
        "vietnamese",
        "mexican",
        "turkish",
        "saudi",
        "emirati",
        "irish",
        "scottish",
        "belgian",
        "austrian",
        "portuguese",
        "greek",
        "czech",
        "romanian",
        "hungarian",
        "us",
        "u.s.",
        "uk",
        "u.k.",
        "eu",
    ]
)
# Words after an organisation's name that make the phrase about one of its products or
# assets: the name before them is still the organisation ("pCloud Password Manager").
ASSET_WORDS = frozenset(
    [
        "password",
        "manager",
        "pass",
        "platform",
        "app",
        "apps",
        "cloud",
        "servers",
        "server",
        "systems",
        "system",
        "network",
        "accounts",
        "account",
        "website",
        "site",
        "store",
        "registry",
        "package",
        "manager",
        "intermediate",
        "ca",
        "certificates",
        "certificate",
        "keys",
        "key",
        "infrastructure",
        "portal",
        "service",
        "services",
        "database",
        "databases",
        "data",
        "security",
        "cyber",
    ]
)
# Product-like things compromised: the name before them is a product, not a victim.
PRODUCT_THINGS = frozenset(
    [
        "utility",
        "utilities",
        "app",
        "apps",
        "extension",
        "extensions",
        "plugin",
        "plugins",
        "add-on",
        "add-ons",
        "package",
        "packages",
        "library",
        "libraries",
        "installer",
        "installers",
        "download",
        "downloads",
        "update",
        "updates",
        "repositories",
        "repository",
        "repos",
        "repo",
        "servers",
        "server",
        "appliances",
        "appliances",
        "devices",
        "device",
        "routers",
        "router",
        "instances",
    ]
)
ROLE_WORDS = frozenset(
    [
        "researcher",
        "researchers",
        "team",
        "security",
        "threat",
        "intelligence",
        "unit",
        "lab",
        "labs",
        "research",
        "analysts",
        "analyst",
        "experts",
        "expert",
    ]
)
_POSSESSIVE = re.compile(r"['’]s?\s+")


def _norm(text: str) -> str:
    return " ".join(text.replace("’", "'").split())


def _words(name: str) -> list[str]:
    return name.replace("’", "'").split()


def _strip_owner(name: str, keep_role_owner: bool = False) -> str:
    """ "France's AFP" is AFP; "U.S. Treasury's Financial Crimes Agency" is the agency. For a
    reporter, "Okta's Threat Intelligence team" is Okta (``keep_role_owner``)."""
    parts = _POSSESSIVE.split(name.replace("’", "'"))
    if len(parts) < 2:
        return name
    owner, rest = " ".join(parts[:-1]), parts[-1]
    rest_words = [w.casefold() for w in rest.split()]
    if keep_role_owner and all(w in ROLE_WORDS or w in GENERIC for w in rest_words):
        return owner
    if not rest or not _CAP.match(rest):
        return name  # "Japan's education ministry": the whole phrase names it
    return rest


def _trim(name: str, drop: frozenset[str], *, nationality: bool = False) -> str:
    """Drop describing words from both ends: "New Boston Scientific" is Boston Scientific,
    "Hex Package Manager" is Hex, "Google Researcher" is Google. A nationality word is dropped
    only with ``nationality`` (a reporter: "U.S. CISA"); "US Air Force" is a name."""
    words = _words(name)
    while words and (
        words[0].casefold() in LEADING or (nationality and words[0].casefold() in DEMONYMS)
    ):
        words = words[1:]
    while words and words[-1].casefold() in drop:
        words = words[:-1]
    while words and words[-1].casefold() in {"and", "of", "for", "&", "the"}:
        words = words[:-1]
    return " ".join(words)


def _is_generic(name: str) -> bool:
    return all(
        w.casefold().strip(".,") in GENERIC
        or w.casefold().strip(".,") in DEMONYMS
        or re.fullmatch(r"[\d.,]+[kKmM]?", w)
        or w.casefold() in {"and", "of", "for", "&", "the"}
        for w in _words(name)
    )


def _title_case(headline: str) -> bool:
    """A headline whose ordinary words are capitalised, so capitals do not mark names."""
    words = [w for w in re.findall(r"[A-Za-z][\w'’-]*", headline) if len(w) > 3]
    return bool(words) and sum(w[0].isupper() for w in words) / len(words) > 0.6


def _known(name: str, record: SourceRecord) -> bool:
    cat = catalog.load()
    if cat.by_name(name) or cat.resolve(name):
        return True
    tags = {str(t).casefold() for t in (record.metadata or {}).get("categories", [])}
    if name.casefold() in tags:
        return True
    # The excerpt is in sentence case: a name it spells with a capital is a name ("eMudhra" for
    # the headline's "EMudhra"); an ordinary word it writes in lower case ("ports") is not.
    return any(
        m.group(0) != m.group(0).casefold()
        for m in re.finditer(rf"(?<!\w){re.escape(name)}(?!\w)", record.excerpt, re.IGNORECASE)
    )


def _valid_victim(name: str, record: SourceRecord, *, in_headline: bool) -> bool:
    cat = catalog.load()
    if not name or len(name) < 2 or _is_generic(name):
        return False
    if cat.is_not_organization(name) or cat.is_region(name):
        return False
    if any(a.name.casefold() == name.casefold() for a in cat.threat_actors) or cat.actors_in(name):
        return False
    words = {w.casefold() for w in _words(name)}
    if words & {"apt", "gang", "hackers", "attackers"} or (
        "group" in words and words & {"threat", "hacking", "hacker", "ransomware", "cyber", "apt"}
    ):
        # "Cold Relic APT ...": the attacker, never the victim. "Flight Centre Travel Group" is a
        # company: a group is an attacker only when its name says so.
        return False
    if in_headline and _title_case(record.headline) and not _known(name, record):
        # "Attackers in Binance Breach": a title-case headline capitalises every word, so a
        # name is trusted only when something else gives it too.
        return _distinctive(name)
    return True


def _distinctive(name: str) -> bool:
    """One word no headline would capitalise by accident: inner capitals or digits
    ("1Password", "pCloud"), a domain ("Hex.pm"), or an acronym that is not a common one
    ("FIFA", not "AI"). A title-case headline capitalises every other word, so anything else
    ("Ports", "Third-Party", "Cold Relic APT Turns One") is trusted only when the catalog, the
    publisher's tags or the excerpt also give it."""
    words = _words(name)
    if len(words) != 1:
        return False
    w = words[0]
    if re.search(r"[A-Za-z]\d|\d[A-Za-z]", w) or re.search(r"[a-z][A-Z]", w):
        return True
    if "." in w.strip(".") and not w.casefold().startswith(("u.s", "u.k")):
        return True
    return bool(re.fullmatch(r"[A-Z]{2,6}", w)) and w.casefold() not in COMMON_ACRONYMS


COMMON_ACRONYMS = frozenset(
    [
        "ai",
        "apt",
        "us",
        "uk",
        "eu",
        "un",
        "rce",
        "cve",
        "vpn",
        "api",
        "ceo",
        "cto",
        "ciso",
        "it",
        "ot",
        "iot",
        "ics",
        "llm",
        "saas",
        "ddos",
        "dos",
        "mfa",
        "sso",
        "poc",
        "ip",
        "url",
        "dns",
        "sql",
        "xss",
        "csrf",
        "ssrf",
        "tls",
        "ssl",
        "http",
        "usb",
        "pc",
        "os",
        "uae",
        "nato",
        "fbi",
        "cia",
        "nsa",
        "doj",
    ]
)


# Capitalised headline words that are ordinary English, not names.
COMMON_TITLE_WORDS = frozenset(
    [
        "attackers",
        "hackers",
        "breach",
        "breached",
        "data",
        "cyber",
        "cyberattack",
        "attack",
        "attacks",
        "new",
        "second",
        "weakness",
        "controls",
        "missing",
        "known",
        "targeted",
        "target",
        "malware",
        "ransomware",
        "security",
        "flaw",
        "flaws",
        "critical",
        "zero",
        "day",
        "exposes",
        "exposed",
        "stolen",
        "leak",
        "leaked",
        "report",
        "reports",
    ]
)


def _entry(name: str):
    cat = catalog.load()
    return cat.by_name(name) or cat.resolve(name)


def _role(role: str, name: str, evidence: str, record: SourceRecord, field=None) -> Role:
    name = name.strip(" ,;:")
    if field is None and name.endswith(".") and len(name.split()[-1]) > 5:
        name = name[:-1]  # "according to watchTowr." ends a sentence; "Inc." is a name
    entry = _entry(name)
    return Role(
        role=role,
        name=entry.name if entry and entry.name.casefold() == name.casefold() else name,
        key=entry.key if entry else None,
        record_id=record.record_id,
        evidence=_norm(evidence),
        field=field,
    )


# --- victim wording ---------------------------------------------------------------------------

_I = "(?i:{})".format


def _C(pattern: str) -> re.Pattern[str]:
    return re.compile(pattern, re.IGNORECASE)


BREACH_NOUN = _I(
    r"(?:a |an |the )?(?:potential |possible |major |massive |new )?(?:data |security |cyber ?security )?"
    r"(?:breach(?:es)?|cyber[- ]?attacks?|cyber[- ]?incidents?|security incidents?|incidents?"
    r"|intrusions?|hack\b|ransomware attack|attack|compromise)"
)
SELF_REPORT_VERB = _I(
    r"(?:confirms?|confirmed|discloses?|disclosed|says|said|reports?|reported|admits?|admitted"
    r"|notifies|notified|warns of|warned of|investigates|investigating|suffers|suffered"
    r"|announces|announced|probes|is investigating)"
)
DESCRIPTOR = r"(?:[A-Z][a-z]+ (?:giant|firm|maker|company|provider|vendor|platform|operator|retailer|startup|chain) )?"
INSTITUTION = (
    rf"(?:(?:{_WORD}['’]s|[A-Z][a-z]+) (?:[a-z]+ ){{0,3}}(?:ministry|department|government|agency"
    r"|council|parliament|police|regulator|health service|hospital|university|airline|bank))"
)
# A phrase that describes the organisation a name then gives: "French bank BRED", "UK retailer
# Marks and Spencer", "Japanese carmaker Nissan", "US health insurer Aflac". The description is
# never the name; it is kept only when no name follows it (see victim_evidence).
KIND_NOUN = (
    r"(?:bank|lender|airline|carrier|hospital|university|council|insurer|retailer|carmaker"
    r"|automaker|manufacturer|maker|giant|firm|company|provider|vendor|platform|operator|startup"
    r"|chain|group|telco|telecom|broker|exchange|fintech|supermarket|grocer|brand)"
)
DESCRIPTION = (
    rf"(?P<desc>(?:{_WORD}['’]s |[A-Z][\w.-]* )?(?:[a-z][\w-]* ){{0,3}}{KIND_NOUN}) "
    r"(?=[A-Z0-9]|[a-z]+[A-Z])"
)
SUBJECT = rf"(?:{DESCRIPTION})?(?P<name>{INSTITUTION}|{NAME})"
ASSET = r"(?P<asset>(?: [a-z][\w-]*){0,3})"
HIT_VERB = _I(
    r"(?:(?:was|were|has been|had been|is|have been) )?(?:reportedly |allegedly |likely )?"
    r"(?:hacked|breached|compromised|hit by|targeted by|struck by|attacked|infiltrated)"
)

HEADLINE_VICTIM = [
    # "College Board confirms data breach", "Software giant SAP confirms cyber incident",
    # "FIFA Says It Has Been Victim of a Cyberattack", "Japan's education ministry discloses
    # breach of government procurement system", "pCloud confirms password manager hack".
    re.compile(
        rf"^(?:{DESCRIPTOR}){SUBJECT} {SELF_REPORT_VERB}"
        rf"(?: (?i:it|that it|it has|it was|it had))?(?: (?i:has been|was|had been|been))?"
        rf"(?i: (?:the |a )?victim of)?(?: [a-z][\w-]*){{0,2}} {BREACH_NOUN}"
    ),
    # "FIFA says hackers accessed 'limited set of personal and business information'".
    re.compile(
        rf"^(?:{DESCRIPTOR}){SUBJECT} {SELF_REPORT_VERB}(?: that)? (?i:hackers|attackers|threat actors"
        r"|an attacker|cybercriminals|a hacker) (?i:accessed|breached|stole|compromised|gained access"
        r"|infiltrated|hacked|obtained)"
    ),
    # "New Boston Scientific data breach", "1Password Breach Exposes", "Attackers in Binance
    # Breach", "Australia's Flight Centre Data Breach".
    re.compile(rf"{SUBJECT} (?i:data |security )?(?i:breach(?:es)?)\b(?! (?i:of|at|in) [A-Z])"),
    # "1Password Hacked", "pCloud Password Manager Hit by Cyber Attack", "US Air Force cloud
    # platform reportedly hacked".
    re.compile(rf"{SUBJECT}{ASSET} {HIT_VERB}\b"),
    # "1Password customer data stolen", "<X> data leaked".
    re.compile(
        rf"{SUBJECT} (?i:customer |user |employee |patient |internal )?(?i:data|records|information"
        r"|files|source code|emails) (?i:stolen|leaked|exposed|dumped)"
    ),
    # "British government takes services offline following 'cyber incident'", "U.S. Treasury's
    # Financial Crimes Agency Takes Some Systems Offline After Cyber Intrusion".
    re.compile(
        rf"^{SUBJECT} (?i:takes|took|taking|knocks|pulls) (?i:(?:some|several|its|key|main) )?"
        r"(?i:services|systems|platforms?|websites?|operations|networks?)(?: \w+)? (?i:offline|down)"
        rf" (?i:following|after|amid|due to|in response to) .{{0,12}}{BREACH_NOUN}"
    ),
    # "Cyberattack disrupts global news distribution platform at France's AFP", "Hackers
    # breach Example Corp", "ransomware attack on Example Corp".
    re.compile(
        _I(
            r"(?:cyber[- ]?attacks?|ransomware(?: attacks?)?|hackers|attackers|threat actors"
            r"|breach|intrusion)"
        )
        + r" "
        + _I(
            r"(?:disrupts?|disrupted|breach(?:es|ed)?|hacks?|hacked|hits?|compromise[sd]?|cripples?"
            r"|crippled|on|at|against)"
        )
        + rf"(?: [a-z][\w-]*){{0,5}}(?: (?i:at|of|on))? {SUBJECT}"
    ),
]
EXCERPT_VICTIM = [
    # "College Board has confirmed it suffered a data breach", "FIFA confirmed it was the
    # victim of a cyberattack", "The Department for Work and Pensions said Friday that it had
    # experienced a cyber incident".
    re.compile(
        rf"{SUBJECT}(?: \([A-Z][\w.]*\))? (?:has |had )?(?:confirmed|disclosed|said|says|announced"
        r"|reported|admitted|notified)(?: [A-Z][a-z]+day| on [A-Z][a-z]+day| this week| today)?"
        r"(?: that)? (?:it|they) (?:has |had |was |were )?(?:suffered|experienced|been hit by|was hit"
        r"|hit by|the victim of|a victim of|victim of|detected|identified|targeted by|been targeted)"
        rf"(?: [a-z][\w-]*){{0,3}} {BREACH_NOUN}"
    ),
    # "Agence France-Presse was hit by a cyberattack", "FinCEN has been hit by a cybersecurity
    # incident".
    re.compile(
        rf"{SUBJECT}(?: \((?P<abbr>[A-Z][\w.]*)\))? (?:was|has been|had been|were) (?:hit|breached"
        r"|hacked|compromised|attacked) by"
    ),
    # "Hackers breached the digital identification and document storage application myColorado".
    re.compile(
        r"(?:[Hh]ackers|[Aa]ttackers|[Tt]hreat actors|[Aa]n attacker) (?:breached|hacked"
        rf"|compromised|infiltrated|broke into)(?: the)?(?: [a-z][\w-]*){{0,6}} {SUBJECT}"
    ),
    # "An attacker ran ... commands ... on six production servers of Hex.pm".
    re.compile(
        r"(?:[Hh]ackers|[Aa]ttackers?|[Tt]hreat actors?|[Aa]n attacker)\b.{0,80}?"
        rf"(?:servers|systems|network|infrastructure|accounts|databases?) of {SUBJECT}"
    ),
]


def victim_evidence(record: SourceRecord, name: str | None = None) -> list[Role]:
    """Victims the record's own words support, each with those words. With ``name``, only that
    organisation, matched in the same wording (the check a model's proposal must pass)."""
    found: list[Role] = []
    institutions: list[Role] = []
    for text, patterns, in_headline in (
        (record.headline, HEADLINE_VICTIM, True),
        (record.excerpt, EXCERPT_VICTIM, False),
    ):
        for pattern in patterns:
            if name is not None:
                pattern = re.compile(
                    pattern.pattern.replace(
                        "(?P<name>" + _SUBJECT_INNER + ")", f"(?P<name>{re.escape(name)})"
                    )
                )
            for match in pattern.finditer(_norm(text)):
                candidate = _victim_name(match)
                if candidate is None:
                    continue
                if name is not None:
                    # The model's name passes the same refusals (never a country, region,
                    # reporter, agency, threat actor or description), and the wording matched
                    # here is what binds it to being hit.
                    if not _valid_victim(name, record, in_headline=False):
                        return []
                    candidate = name
                elif _one_of_many(candidate):
                    continue  # "French bank", "Spanish airline": a description, not a name
                elif re.fullmatch(INSTITUTION, candidate) and _is_generic(candidate):
                    # "British government": a national body named by its country. Kept only
                    # when nothing in the record names the body more precisely. "French bank"
                    # is one of many and names nothing: never kept.
                    institutions.append(_role("victim", candidate, match.group(0), record))
                    continue
                elif not _valid_victim(candidate, record, in_headline=in_headline) or _platform_use(
                    match
                ):
                    continue
                found.append((match.start(), _role("victim", candidate, match.group(0), record)))
        if found and in_headline:
            # The headline's claim is the incident's; the excerpt is read only when the
            # headline names no victim.
            break
    ordered = [role for _, role in sorted(found, key=lambda f: f[0])]
    if not ordered and institutions:
        ordered = institutions[:1]
    return _dedupe_names(ordered)


_SUBJECT_INNER = f"{INSTITUTION}|{NAME}"
# Institutions a country has many of: "French bank" or "UK university" describes, never names.
ONE_OF_MANY = frozenset(["bank", "airline", "hospital", "university", "council"])


def _one_of_many(name: str) -> bool:
    words = name.split()
    return (
        bool(re.fullmatch(INSTITUTION, name))
        and words[-1].casefold() in ONE_OF_MANY
        and _is_generic(" ".join(words[:-1]) or "the")
    )


def _victim_name(match: re.Match) -> str | None:
    name = match.group("name")
    groups = match.groupdict()
    if groups.get("abbr") and len(name.split()) > 3:
        name = groups["abbr"]
    if re.match(INSTITUTION, name) and not _POSSESSIVE.search(name.split()[0] + " "):
        return name
    if re.fullmatch(INSTITUTION, name):
        return name
    name = _strip_owner(name)
    return _trim(name, ASSET_WORDS) or None


def _platform_use(match: re.Match) -> bool:
    """ "Q-Dir and DesktopOK Windows utilities compromised": the thing compromised is a product.
    "GitHub Account Breach": an account on a platform, whose holder (not the platform) was hit."""
    asset = (match.groupdict().get("asset") or "").split()
    name_words = match.group("name").split()
    last = (asset[-1] if asset else name_words[-1]).casefold()
    return last in PRODUCT_THINGS or last in {"account", "accounts"}


def _dedupe_names(found: list[Role]) -> list[Role]:
    """One role per organisation: "pCloud" and "pCloud Pass" are one; the shorter name (the
    organisation over its product) and the first evidence are kept."""
    out: list[Role] = []
    for role in found:
        n = role.name.casefold()
        same = next(
            (
                o
                for o in out
                if o.name.casefold() == n
                or _prefix(o.name, role.name)
                or _prefix(role.name, o.name)
            ),
            None,
        )
        if same is None:
            out.append(role)
        elif len(role.name) < len(same.name):
            out[out.index(same)] = replace(role, evidence=same.evidence)
    return out


def _prefix(short: str, long: str) -> bool:
    s, l = _words(short.casefold()), _words(long.casefold())
    return len(s) < len(l) and l[: len(s)] == s


# --- reporters, vendors and products ----------------------------------------------------------

REPORTER_VERB = _I(
    r"(?:links|ties|attributes|tracks|finds|found|uncovers|discovers|details|shows|demonstrates"
    r"|reveals|identifies|exposes|traces|catches|warns|says|reports|confirms|analy[sz]es"
    r"|explores|examines|flags|spots|observes|adds)"
)
VENDOR_VERB = _I(
    r"(?:patches|fixes|addresses|removes|blocks|releases|unveils?|launch(?:es)?|debuts|announces"
    r"|introduces|rolls out|open-sources|ships|updates|expands|adds|drops|makes)"
)
HEADLINE_SPEAKER = re.compile(
    rf"^(?:{DESCRIPTOR})(?P<name>{NAME})(?: (?i:researchers?|security team|threat intelligence(?: team)?))?"
    rf" (?P<verb>{REPORTER_VERB}|{VENDOR_VERB})\b"
)
EXCERPT_REPORTER = [
    re.compile(rf"(?:according to|per) (?:the )?(?P<name>{NAME})"),
    re.compile(
        rf"(?:tracked|discovered|observed|reported|identified|uncovered|disclosed|found|flagged)"
        rf" by (?:the )?(?P<name>{NAME})"
    ),
    re.compile(rf"(?P<name>{NAME}) (?:security )?researchers?\b"),
    re.compile(
        rf"(?:^|[.!?] |, |company |firm |vendor |agency |team )(?:The )?(?P<name>{NAME})"
        r"(?: \([A-Z][\w.]*\))? (?:said|says|discovered|found|observed|reported|is tracking"
        r"|identified|uncovered|disclosed|detailed|explores|analy[sz]es|examines|published"
        r"|have identified|has identified|has disclosed|traced)\b"
    ),
]
# Speakers whose own incident the headline reports: a victim, not a reporter.
NOT_REPORTERS = frozenset(
    {"hackers", "attackers", "researchers", "experts", "officials", "threat actors", "ai agents"}
)


def _owner_spelling(victim: Role, record: SourceRecord) -> Role:
    """A title-case headline capitalises "eMudhra" as "EMudhra"; the excerpt's spelling wins."""
    found = re.search(rf"(?i)(?<![\w.]){re.escape(victim.name)}(?![\w.])", record.excerpt)
    if (
        found
        and found.group(0) != victim.name
        and found.group(0).casefold() == victim.name.casefold()
    ):
        return replace(victim, name=found.group(0))
    return victim


SELF_CLAUSE = re.compile(
    r"^(?: [A-Z][a-z]+day| on [A-Z][a-z]+day| this week| today)?(?: that)? (?:it|they)"
    r" (?:had|has|have|was|were|suffered|experienced|is|detected|fixed)\b"
)


def _split_names(raw: str) -> list[str]:
    """ "Mandiant and Google Threat Intelligence Group" is two; "Department for Work and
    Pensions" is one."""
    parts = re.split(r" (?:and|&) ", raw)
    if len(parts) > 1 and re.search(r" (?:for|of) ", parts[0]):
        return [raw]
    return parts


def _reporter_names(match: re.Match) -> list[str]:
    if SELF_CLAUSE.match(match.string[match.end() :]):
        return []  # "<X> said that it had experienced a cyber incident": a victim's own report
    raw = _strip_owner(match.group("name"), keep_role_owner=True)
    names = _split_names(raw)
    out = []
    for n in names:
        n = _trim(n, ROLE_WORDS | frozenset({"u.s.", "us"}), nationality=True)
        actor = any(a.name.casefold() == n.casefold() for a in catalog.load().threat_actors)
        if n and n.casefold() not in NOT_REPORTERS and not _is_generic(n) and not actor:
            out.append(n)
    return out


INCIDENT_NOUN = re.compile(r"(?i)\b(?:breach|hack|attack|leak|incident)\w*\b")


def _names_victim(name: str, victims) -> bool:
    n = name.casefold()
    return any(
        v.name.casefold() == n or _prefix(v.name, name) or _prefix(name, v.name) for v in victims
    )


def reporters_and_vendors(record: SourceRecord, victims: list[Role]):
    reporters: list[Role] = []
    vendors: list[Role] = []
    headline = _norm(record.headline)
    speaker = HEADLINE_SPEAKER.match(headline)
    if speaker:
        names = _split_names(speaker["name"])
        verb = speaker["verb"].casefold()
        for raw in names:
            name = _trim(
                _strip_owner(raw, keep_role_owner=True),
                ROLE_WORDS | {"u.s.", "us"},
                nationality=True,
            )
            if not name or name.casefold() in NOT_REPORTERS or _is_generic(name):
                continue
            if _names_victim(name, victims) or INCIDENT_NOUN.search(name):
                continue  # "1Password Breach Exposes", "Hex Package Manager Warns of ... Breach"
            if verb == "adds" and _C(r"\bcatalog\b").search(headline):
                reporters.append(_role("reporter", name, speaker.group(0), record))
            elif re.fullmatch(VENDOR_VERB, verb):
                vendors.append(_role("vendor", name, speaker.group(0), record))
            elif re.fullmatch(REPORTER_VERB, verb):
                reporters.append(_role("reporter", name, speaker.group(0), record))
    for pattern in EXCERPT_REPORTER:
        for match in pattern.finditer(_norm(record.excerpt)):
            for name in _reporter_names(match):
                if _names_victim(name, victims):
                    continue
                if catalog.load().is_region(name):
                    continue
                reporters.append(_role("reporter", name, match.group(0), record))
    # "Google" and "Google Project Zero" are one reporter, as "pCloud" and "pCloud Pass" are
    # one victim.
    return _dedupe_names(_unique(reporters)), _unique(vendors)


FLAW_KINDS = frozenset({"vulnerability", "exploitation", "patch_release", "supply_chain"})
NON_FLAW_INCIDENTS = frozenset({"breach", "attack", "ransomware", "attacker_claim", "other"})


def products(
    record: SourceRecord, victims, reporters, vendors, kind: str = "vulnerability"
) -> tuple[list[Role], list[Role]]:
    """Products from structured fields, else catalog products the headline names; and the
    vendor of each, from the structured vendor field or the catalog."""
    metadata = record.metadata or {}
    found: list[Role] = []
    makers: list[Role] = []
    product = metadata.get("product")
    vendor = metadata.get("vendor")
    if isinstance(product, str) and product.strip() and product.casefold() != "multiple products":
        name = extractor.structured_name(product, vendor if isinstance(vendor, str) else "")
        found.append(_role("product", name, product.strip(), record, field="product"))
    elif isinstance(product, str) and isinstance(vendor, str) and vendor.strip():
        # "Apple Multiple Products": the products the entry's own sentence names ("Apple iOS,
        # iPadOS, macOS, Safari, tvOS and watchOS contain ..."), in its words, when the catalog
        # knows them as the vendor's.
        maker = catalog.load().resolve(vendor)
        seen = set()
        for entry, start, end in catalog.load().matches_in(record.excerpt):
            words = record.excerpt[start:end]
            if maker and entry.vendor == maker.key and words.casefold() not in seen:
                seen.add(words.casefold())
                found.append(
                    Role(
                        role="product",
                        name=words,
                        key=entry.key,
                        record_id=record.record_id,
                        evidence=words,
                        field="excerpt",
                    )
                )
    if isinstance(vendor, str) and vendor.strip():
        makers.append(_role("vendor", vendor.strip(), vendor.strip(), record, field="vendor"))
    if found or makers or classifier.source_prior(record.source_id) == "claim":
        return found, makers
    if kind in NON_FLAW_INCIDENTS:
        # Only a flaw story names a product by its headline: in "Customer Data Stolen in GitHub
        # Account Breach" GitHub is how the attackers got in, not what the story is about (#26).
        return found, makers
    if shared_terms.names_several_products(record):
        # "U.S. CISA adds Drupal Core and GeoServer flaws ...": a round-up names products of other
        # incidents, never of the one it joins.
        return found, makers
    taken = {r.name.casefold() for r in [*victims, *reporters, *vendors]}
    cat = catalog.load()
    flawed = _flawed_products(record) + _package_products(record)
    if kind == "supply_chain":
        flawed += _tampered_products(record)
    if not flawed and not any(True for _ in cat.matches_in(record.headline)):
        for match in EXCERPT_FLAWED.finditer(_norm(record.excerpt)):
            name = _trim(match["name"], frozenset())
            if name and not _is_generic(name) and not _not_a_name(name):
                flawed.append((name, match.group(0)))
                break
    for name, phrase in flawed:
        if name.casefold() not in taken:
            found.append(_role("product", name, phrase, record))
    for entry, start, end in cat.matches_in(record.headline if kind != "supply_chain" else ""):
        # A tampered-software story names the ecosystem (".NET Job Assessments") or the system
        # it runs on, not the tampered software: its products come only from the flaw patterns.
        if entry.name.casefold() in taken or entry.vendor is None:
            continue
        if any(
            _prefix(entry.name, f.name) or f.name.startswith(record.headline[start:end])
            for f in found
        ):
            continue  # already named more precisely ("Juniper Session Smart Conductor")
        if extractor._as_platform(record.headline, start, end):
            continue  # "Windows utilities", "malware for Android": where it runs, not what it is
        found.append(_role("product", entry.name, record.headline[start:end], record))
        maker = cat.by_key(entry.vendor)
        if maker is not None and maker.name.casefold() not in taken:
            makers.append(
                Role(
                    role="vendor",
                    name=maker.name,
                    key=maker.key,
                    record_id=record.record_id,
                    evidence=f"{record.headline[start:end]} (catalog: made by {maker.name})",
                )
            )
    return _own_app(record, _unique(found), _unique(makers), vendors)


# Catalog keys of systems other software runs on. In "WhatsApp Patches ... Android Bug" the bug
# is in WhatsApp's Android app: Android names where it runs, not what was fixed.
PLATFORMS = frozenset(
    {"android", "ios", "ipados", "iphone", "ipad", "macos", "windows", "chromeos", "linux"}
)


def _own_app(record: SourceRecord, found: list[Role], makers: list[Role], speakers: list[Role]):
    """Products with a platform named by a headline whose speaker fixes something it does not
    make taken out: a speaker that is itself a catalog product (WhatsApp) is the product, made by
    its catalog vendor (Meta); any other speaker (Meta, which makes several apps) leaves no
    product rather than a guess."""
    cat = catalog.load()
    speaker_keys = {s.key for s in speakers if s.key}
    if not speaker_keys:
        return found, makers
    out, gone = [], set()
    for product in found:
        entry = cat.by_key(product.key) if product.key else None
        if (
            entry is None
            or entry.key not in PLATFORMS
            or entry.vendor in speaker_keys
            or entry.key in speaker_keys
        ):
            out.append(product)
            continue
        gone.add(entry.vendor)
        for speaker in speakers:
            own = cat.by_key(speaker.key) if speaker.key else None
            if own is None or own.vendor is None:
                continue
            out.append(replace(speaker, role="product"))
            maker = cat.by_key(own.vendor)
            if maker is not None:
                makers.append(
                    Role(
                        role="vendor",
                        name=maker.name,
                        key=maker.key,
                        record_id=record.record_id,
                        evidence=f"{speaker.name} (catalog: made by {maker.name})",
                    )
                )
    makers = [m for m in makers if m.key not in gone]
    return _unique(out), _unique(makers)


FLAWED = [
    # "Unpatched Cacti zero-day", "Critical ScreenConnect Flaw", "NGINX HTTP/2 Use-After-Free".
    re.compile(
        rf"(?P<name>{NAME}) (?i:(?:remote code execution |rce |auth bypass |authentication bypass )?"
        r"(?:zero-days?|0-days?|flaws?|vulnerabilit(?:y|ies)|bugs?))\b"
    ),
    # "Critical vulnerability in OpenJDK Java", "flaw in Example Router".
    re.compile(rf"(?i:vulnerabilit(?:y|ies)|flaws?|zero-days?|bugs?) in (?P<name>{NAME})"),
]


# Title-case headline words that end a clause: the product's name is what follows the last one.
CLAUSE_WORDS = frozenset(
    [
        "hackers",
        "attackers",
        "exploit",
        "exploits",
        "exploited",
        "exploiting",
        "patches",
        "patch",
        "patched",
        "fixes",
        "fix",
        "fixed",
        "including",
        "known",
        "cvss",
        "security",
        "new",
        "unpatched",
        "critical",
        "two",
        "three",
        "four",
        "five",
        "actively",
        "warns",
        "warn",
        "adds",
        "add",
        "disclosed",
        "discloses",
    ]
)


def _after_verbs(name: str) -> str:
    words = _words(name)
    for i in range(len(words) - 1, -1, -1):
        if words[i].casefold().strip(",") in CLAUSE_WORDS or re.fullmatch(r"[\d.,]+", words[i]):
            return " ".join(words[i + 1 :])
    return name


# "Critical binary-parser Flaw": a lowercase package name, confirmed by the excerpt calling it a
# library, package or module ("the popular binary-parser library").
PACKAGE_FLAW = re.compile(
    r"(?P<name>[a-z][a-z0-9]*(?:-[a-z0-9]+)+) (?i:flaws?|vulnerabilit(?:y|ies)|bugs?)\b"
)


def _package_products(record: SourceRecord) -> list[tuple[str, str]]:
    out = []
    for match in PACKAGE_FLAW.finditer(_norm(record.headline)):
        name = match["name"]
        if re.search(
            rf"\b{re.escape(name)} (?:library|package|module|plugin|framework|tool)\b",
            record.excerpt,
        ):
            out.append((name, match.group(0)))
    return out


# "a previously unknown flaw in MONAI Label, an open-source ...": the excerpt names what the
# headline only describes.
EXCERPT_FLAWED = re.compile(
    rf"(?i:flaw|vulnerability|zero-day|bug) in (?:the )?(?P<name>{NAME})"
    r"(?=,|\.(?:\s|$)|\(| \(| is| that)"
)


# "Hackers Trojanize Official Q-Dir and DesktopOK Downloads": the tampered software named.
TAMPERED = re.compile(
    rf"(?i:trojani[sz]e[ds]?|backdoor(?:s|ed)?|compromise[sd]?|poison(?:s|ed)?) (?i:official )?"
    rf"(?P<name>{NAME}) (?i:downloads|installers?|updates|releases|packages)\b"
)


# "Q-Dir and DesktopOK Windows utilities compromised to push Python RAT".
TAMPERED_SUBJECT = re.compile(
    rf"^(?P<name>{NAME}) (?i:utilities|apps|tools|installers|software|plugins|extensions|packages)"
    r" (?i:(?:were |was )?(?:compromised|trojani[sz]ed|backdoored|hijacked))\b"
)
_TRAILING_PLATFORM = re.compile(r"\s+(?:Windows|Android|iOS|macOS|Linux)$")


def _tampered_products(record: SourceRecord) -> list[tuple[str, str]]:
    out = []
    excerpt = _norm(f"{record.headline} {record.excerpt}").casefold()
    headline = _norm(record.headline)
    matches = list(TAMPERED.finditer(headline)) + list(TAMPERED_SUBJECT.finditer(headline))
    for match in matches:
        for part in _split_names(match["name"]):
            name = _TRAILING_PLATFORM.sub("", _trim(part, frozenset()))
            # "WP Connect Plugins Before Malicious": the name ends before the kind of thing.
            name = re.split(
                r"\s+(?:Plugins?|Extensions?|Packages?|Before|After|To|For|Releases?)\b", name
            )[0]
            if name and not _is_generic(name) and name.casefold() in excerpt:
                out.append((name, match.group(0)))
    return out


def _flawed_products(record: SourceRecord) -> list[tuple[str, str]]:
    """Names the headline says a flaw is in. One the catalog does not know must also appear,
    word for word, in the excerpt's running text (a clean proper noun, not a headline fragment
    such as "Navigating", "Widespread PHP" or "Google Project Zero Slashes")."""
    out = []
    excerpt = _norm(record.excerpt).casefold()
    for pattern in FLAWED:
        for match in pattern.finditer(_norm(record.headline)):
            for part in _split_names(match.group("name")):
                for name, phrase in _flawed_name(part, match):
                    if _entry(name) or re.search(
                        rf"(?<![\w.]){re.escape(name.casefold())}(?![\w.])", excerpt
                    ):
                        out.append((name, phrase))
    return out


# A headline phrase that is not a name: it ends on a word that joins a clause ("AI Agents Zip
# From Flaw"), starts with a verb in the past tense ("... and Gained Root Access"), or is a
# description of a kind of software ("Medical-Imaging Software").
NOT_A_NAME_END = frozenset({"from", "to", "in", "of", "for", "with", "via", "into", "after", "on"})
KIND_OF_SOFTWARE = frozenset(
    {
        "software",
        "app",
        "apps",
        "application",
        "applications",
        "server",
        "servers",
        "tool",
        "tools",
        "platform",
        "platforms",
        "systems",
        "devices",
    }
)


def _not_a_name(name: str) -> bool:
    words = _words(name)
    if not words:
        return True
    if words[-1].casefold() in NOT_A_NAME_END:
        return True
    if len(words) > 1 and re.fullmatch(r"[A-Z][a-z]+ed", words[0]) and not _entry(name):
        return True
    return (
        len(words) <= 2
        and words[-1].casefold() in KIND_OF_SOFTWARE
        and catalog.load().first_in(name) is None
    )


def _flawed_name(raw: str, match: re.Match) -> list[tuple[str, str]]:
    name = _trim(_after_verbs(raw), frozenset({"rce", "http/2"}))
    if (
        not name
        or _is_generic(name)
        or _not_a_name(name)
        or catalog.load().is_not_organization(name)
        or re.fullmatch(r"(?i)cve-[\d-]+|security|exploit\w*|hackers?|attackers?", name)
    ):
        return []
    return [(name, match.group(0))]


def _unique(roles: list[Role]) -> list[Role]:
    seen, out = set(), []
    for r in roles:
        k = r.key or r.name.casefold()
        if k not in seen:
            seen.add(k)
            out.append(r)
    return out


# --- event types ------------------------------------------------------------------------------

LEGAL = _C(
    r"\b(?:indicted|indictment|arrested|arrests?|charged|charges|sentenced|extradited"
    r"|pleads? guilty|convicted|bail|court|judge|lawsuit|sues|sued|fined|sanctions?|sanctioned"
    r"|seized|takedown|dismantles?|dismantled|regulators?|legislation|law|bill|act\b|feds|doj"
    r"|prosecutors?|accused|action plan|strategy|policy|guidance|delayed"
    r"|disclosure (?:deadlines?|timelines?|polic(?:y|ies)))\b"
)
# An excerpt that says the piece is a column, video or podcast episode (#98: "This installment of
# the Reporters' Notebook video series examines ...").
COMMENTARY_EXCERPT = _C(
    r"\b(?:this installment of|video series|reporters' notebook|podcast episode|in this episode"
    r"|this week's column)\b"
)
EXPLAINER = _C(
    r"^(?:how to|how one|who (?:runs|is|are)|what|why|inside an?|behind the|the rise of|lessons"
    r" from)\b|\?$|\bmost attacked\b|\btop spot\b|\battacks? (?:increase|decline|rise|fall|surge)"
    r"|\bpayments? decline"
)
HEDGED_EXPOSURE = _C(r"\b(?:could|may|might|can) (?:expose|leak|steal|let)\b")
# "VMware vCenter Hit by Another Critical ... Flaw": a product hit by a flaw is a flaw story.
HIT_BY_FLAW = _C(r"\bhit by\b[^!?:]{0,80}?\b(?:flaws?|vulnerabilit(?:y|ies)|bugs?|zero[- ]days?)\b")
ANNOUNCE = _C(
    r"\b(?:unveils?|launch(?:es|ed)?|debuts?|announces?|introduces?|rolls? out|open-sources?"
    r"|lands .{0,40}round|series [a-f]\b|pre-series|funding|raises \$|acquires|acquisition"
    r"|deal\b|% off|black friday|cyber monday|webinar|partners? with|teams? up)"
)
RESEARCH_LEAD = _C(
    r"\b(?:links|ties|attributes|tracks|uncovers|discovers|details|shows|demonstrates|reveals"
    r"|traces|catches|explores|examines|analy[sz]es|unmask(?:s|ed)?)\b"
)
STRONG_INCIDENT = _C(
    r"\b(?:hack(?:s|ed|ers?)?|breach(?:ed|es)?|attack(?:s|ed|ers?)?|cyber[- ]?attacks?|stol(?:en|e)"
    r"|steal\w*|leak(?:s|ed)?|ransomware|malware|exploit\w*|vulnerab\w*|flaws?|zero[- ]days?"
    r"|cve-\d|compromis\w*|intrusions?|backdoor\w*|botnets?|phishing|scams?|incident|poison\w*"
    r"|rat\b|trojan\w*|espionage|spy\w*|threats?)\b"
)
SUPPLY_CHAIN = _C(
    r"\bsupply[- ]chain\b|\bmalicious (?:\w+ )?(?:packages?|extensions?|libraries|plugins?|npm|pypi|nuget)"
    r"|\bpoison(?:s|ed|ing)? (?:\w+ ){0,3}(?:packages?|repositor\w+|updates?|extensions?|plugins?|job)"
    r"|\bbackdoored (?:\w+ ){0,3}(?:packages?|plugins?|extensions?|updates?|versions?|releases?)"
    r"|\btrojani[sz]e[ds]?\b.{0,40}?\b(?:updates?|installers?|downloads?|apps?|packages?)\b"
    r"|\bcompromised to (?:push|deliver|distribute|spread)"
)
EXPLOITED = _C(
    r"\bexploited\b|\bexploiting\b|\bexploits?\b(?! details| chain)|\bunder (?:active )?exploitation\b"
    r"|\bactively (?:exploited|attacked)\b|\bin the wild\b|\bused in attacks\b|\bsuspected of use\b"
    r"|\bactors? targets?\b"
)
PATCHES = _C(
    r"\b(?:patch(?:es|ed)?|fix(?:es|ed)?|addresses|plugs|releases updates for)\b(?: [\w,.]+){0,4}?"
    r" (?:security )?(?:flaws|vulnerabilities|bugs|zero-days)\b|patch tuesday"
)
BREACH_WORDS = _C(
    r"\bbreach(?:ed|es)?\b|\bhacked\b|\bhack\b|\bstolen\b|\bstole\b|\bleak(?:ed|s)?\b(?! site)"
    r"|\bdata (?:theft|exposure)\b|\bexposes? (?:\w+ )?(?:data|records|details|information)\b"
    r"|\bprompt theft\b|\bcompromised\b"
)
ATTACK_WORDS = _C(
    r"\bcyber[- ]?attacks?\b|\bcyber[- ]?incident\b|\bsecurity incident\b|\bintrusion\b"
    r"|\bhit by\b|\bdisrupts?\b|\boffline\b|\bvictim of\b|\bunauthori[sz]ed payments\b"
    r"|\bhijack\w*\b|\bcompromise\b"
)
FLAW_WORDS = _C(
    r"\bvulnerabilit(?:y|ies)\b|\bflaws?\b|\bcve-\d{4}-\d+|\bbugs?\b|\bzero[- ]days?\b|\b0[- ]day\b"
    r"|\brce\b|\bremote code execution\b|\buse-after-free\b|\bsandbox[- ]escape\b"
)
THREAT_TOPIC = _C(
    r"\b(?:malware|rat|trojan\w*|backdoor\w*|botnet|spyware|infostealer|stealer|apt\b|espionage"
    r"|phishing kits?|c2\b|command-and-control|threat actors?|threat group|threat cluster)\b"
)
ACTOR_LEAD = _C(
    r"^(?:[\w-]+[- ](?:linked|nexus|aligned|backed|sponsored)\b|(?:russia|china|iran|north korea)['’]s"
    r"|state[- ]sponsored)"
)
VICTIM_VERB_AFTER_ACTOR = _C(
    r"\b(?:breach(?:es|ed)?|hack(?:s|ed)?|compromise[sd]?|hit|steal|stole)\b"
)


def record_type(record: SourceRecord, victims: list[Role], reporters: list[Role]) -> str:
    """The kind of event one record reports (``EVENT_TYPES``), from its source and its words."""
    prior = classifier.source_prior(record.source_id)
    metadata = record.metadata or {}
    headline = _norm(record.headline)
    if prior == "claim":
        return "attacker_claim"
    if prior == "exploited":
        return "exploitation"
    if record.source_id == "msrc-update-guide":
        return "exploitation" if metadata.get("exploited") is True else "vulnerability"
    if (
        classifier.is_roundup(record)
        or classifier.commentary_tagged(metadata)
        or COMMENTARY_EXCERPT.search(record.excerpt.replace("’", "'"))
    ):
        return "commentary"
    if classifier.PROMOTIONAL.search(f"{headline}\n{record.excerpt}") and not victims:
        return "commentary" if _C(r"webinar").search(headline) is None else "announcement"
    if LEGAL.search(headline) and not victims:
        return "legal_policy"
    if ANNOUNCE.search(headline) and not victims:
        return "announcement"
    if prior == "research":
        # Vendor research blogs are research whatever they cover (as the classifier files
        # them), unless the headline itself says a named organisation was hit.
        headline_victims = [v for v in victims if v.evidence and v.evidence in headline]
        return "breach" if headline_victims else "research"
    if prior == "advisory":
        return (
            "exploitation" if EXPLOITED.search(f"{headline} {record.excerpt}") else "vulnerability"
        )
    if HIT_BY_FLAW.search(headline):
        return "vulnerability"
    if EXPLAINER.search(headline) and not victims:
        # "Who Runs the Ransomware Group Qilin?", "How to ...", "Inside an AI Attack Against a US
        # Retailer", "Africa Retakes Top Spot as Most Attacked Region": analysis, not an incident.
        return "research"
    if FLAW_WORDS.search(headline) and HEDGED_EXPOSURE.search(headline):
        # "GnuPG Warns Critical GPGME Flaw Could Expose App Data": a flaw, not a breach.
        return "vulnerability"
    speaker = HEADLINE_SPEAKER.match(headline)
    if speaker and not victims:
        verb = speaker["verb"].casefold()
        if RESEARCH_LEAD.fullmatch(verb) or (
            verb in {"says", "warns", "reports", "confirms", "finds", "found"}
            and not STRONG_INCIDENT.search(headline[speaker.end() :])
        ):
            if RESEARCH_LEAD.fullmatch(verb) or STRONG_INCIDENT.search(headline):
                return "research"
            return "announcement"
        if re.fullmatch(VENDOR_VERB, verb) and not STRONG_INCIDENT.search(headline):
            return "announcement"
    researchers_lead = re.match(r"(?i)^researchers?\b", headline) or _C(
        r"\blet researchers\b|\bresearchers? (?:show|demonstrate|find|found|catch|uncover)"
    ).search(headline)
    if researchers_lead and not victims and not _C(r"\bprompt theft|stole\b").search(headline):
        return "research"
    if _C(r"\bransomware\b").search(headline) and not LEGAL.search(headline):
        return "ransomware"
    if SUPPLY_CHAIN.search(headline) or (
        SUPPLY_CHAIN.search(record.excerpt)
        and not FLAW_WORDS.search(headline)
        and not victims
        and _C(r"\bpackages?|repositor|plugins?|extensions?\b").search(headline)
    ):
        return "supply_chain"
    if PATCHES.search(headline):
        return "patch_release"
    if ACTOR_LEAD.search(headline) or (
        _actor_named(headline) and not VICTIM_VERB_AFTER_ACTOR.search(headline)
    ):
        after = ACTOR_LEAD.sub("", headline)
        if not victims and not VICTIM_VERB_AFTER_ACTOR.search(
            after.split(" ", 3)[-1] if after else ""
        ):
            return "research"
    if EXPLOITED.search(headline) and (
        FLAW_WORDS.search(headline) or not BREACH_WORDS.search(headline)
    ):
        return "exploitation"
    if BREACH_WORDS.search(headline) or (victims and BREACH_WORDS.search(record.excerpt)):
        if not ATTACK_WORDS.search(headline) or _C(
            r"\bbreach|stolen|stole|leak|exposes?|theft|hack\b|accessing"
        ).search(headline):
            return "breach"
        return "attack"
    if ATTACK_WORDS.search(headline):
        return "attack"
    if THREAT_TOPIC.search(headline) and not victims:
        return "research"
    if FLAW_WORDS.search(headline):
        return "vulnerability"
    if not classifier.INCIDENT_SIGNALS.search(headline) and not victims:
        # A headline with no incident words: an excerpt about a threat actor makes it research.
        return "research" if THREAT_TOPIC.search(record.excerpt) else "commentary"
    return "other"


def _actor_named(headline: str) -> bool:
    return any(headline.startswith(a.name) for a in catalog.load().threat_actors)


# --- records and events -----------------------------------------------------------------------


def for_record(record: SourceRecord) -> Found:
    """The roles and event type one record supports."""
    metadata = record.metadata or {}
    victims: list[Role] = []
    claimed = metadata.get("victim")
    if isinstance(claimed, str) and claimed.strip():
        # A claimed name is shown cleaned (pipeline.claims); a placeholder names nobody.
        if not claims.is_placeholder(claimed):
            name = claims.clean_victim(claimed)
            victims.append(_role("victim", name, name, record, field="victim"))
    elif (
        classifier.source_prior(record.source_id) not in {"exploited"}
        and record.source_id != "msrc-update-guide"
    ):
        victims = victim_evidence(record)
    reporters, vendors = reporters_and_vendors(record, victims)
    kind = record_type(record, victims, reporters)
    if HIT_BY_FLAW.search(_norm(record.headline)):
        # Hit by a flaw, not breached: the product is what the flaw is in, not a victim.
        victims = [v for v in victims if not HIT_BY_FLAW.search(v.evidence or "")]
    if kind in NOT_INCIDENTS:
        # Not an incident: whoever it names was not hit by it.
        victims = []
    product_roles, makers = products(record, victims, reporters, vendors, kind)
    if (
        kind == "vulnerability"
        and not product_roles
        and _C(r"\b(?:could|may|might)\b").search(record.headline)
    ):
        # "'God Mode' Flaws Could Wreak Border-Control Havoc": what might happen in systems the
        # story does not name is research, not an incident.
        kind = "research"
    product_names = " ".join(p.name for p in product_roles).casefold()
    reporters = [
        r
        for r in reporters
        if r.name.casefold() not in NOT_REPORTERS
        and not FLAW_WORDS.search(r.name)
        and not _C(r"\bexploit\w*|\bdiscloses\b|\bwarns\b").search(r.name)
        and r.name.casefold() not in product_names
    ]
    victims = [_owner_spelling(v, record) for v in victims]
    # A speaker that turned out to be the product (WhatsApp) is not also its own maker.
    product_keys = {p.key for p in product_roles if p.key}
    vendors = _unique([v for v in vendors if not (v.key and v.key in product_keys)] + makers)
    return Found(
        event_type=kind,
        victims=tuple(victims),
        products=tuple(product_roles),
        vendors=tuple(vendors),
        reporters=tuple(
            r
            for r in reporters
            if r.name.casefold()
            not in {v.name.casefold() for v in vendors if r.evidence == v.evidence}
        ),
    )


# Which record decides an event's type: a news or official report over a structured entry, and
# a structured entry over an attacker's claim; the earliest of the best kind.
_RANK = {"press": 0, "advisory": 1, "research": 1, "exploited": 2, "claim": 3}


def for_event(records, *, release_kind: str | None = None) -> Found:
    """Roles of all of an event's records, and the event's type."""
    found = [for_record(r) for r in records]
    if not found:
        return Found(event_type="other")
    # An incident any publisher reports is an incident: a report that types it as one leads
    # over research or commentary about it ("compromised to push Python RAT" over "Hackers
    # Trojanize ... to Deliver Remote Access Malware" read as malware research).
    lead = min(
        range(len(records)),
        key=lambda i: (
            not found[i].is_incident,
            _RANK.get(classifier.source_prior(records[i].source_id), 0),
            i,
        ),
    )
    kind = found[lead].event_type
    if release_kind == "patch_release":
        kind = "patch_release"
    elif release_kind == "exploited_list":
        kind = "exploitation"
    if kind not in NOT_INCIDENTS and kind == "attacker_claim":
        pass
    victims: list[Role] = []
    if kind not in NOT_INCIDENTS:
        for f in found:
            if f.is_incident:
                victims.extend(f.victims)
    if (
        kind in {"breach", "attack"}
        and not victims
        and any(classifier.source_prior(r.source_id) == "exploited" for r in records)
    ):
        # A flaw CISA lists as exploited, found during a breach investigation (#57), is the
        # exploited flaw.
        kind = "exploitation"
    product_roles = tuple(_unique([r for f in found for r in f.products]))
    vendor_roles = tuple(_unique([r for f in found for r in f.vendors]))
    named = " ".join(r.name for r in product_roles + vendor_roles).casefold()
    return Found(
        event_type=kind,
        victims=tuple(_unique(_dedupe_names(victims))),
        products=product_roles,
        vendors=vendor_roles,
        # A maker warning of its own flaw, or a product, is not who reported the incident.
        reporters=tuple(
            r
            for r in _unique([r for f in found for r in f.reporters])
            if r.name.casefold() not in named
        ),
    )
