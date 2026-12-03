"""Shared distinctive terms (#22): the evidence that two reports describe the same event when their
organisation readings and headline wording differ.

Real case: The Hacker News's "13 Malicious NuGet Packages Turn Fake .NET Job Assessments Into
Malware Delivery Traps" and Dark Reading's "Attackers Target .NET Developers With Poisoned Job
Assessments", published 12 hours apart. Before #21 the first was filed under NuGet and the second
under .NET, so "same organisation and similar headline" (pipeline.deduplicator) never compared
them; their headlines' trigram similarity is 0.23, barely over the 0.2 threshold. What they share
is what no other report that week says: "NuGet", "job", "assessments" and the count "13 ...
packages".

The rule (``Rule``): a report joins an event from another source, published within the window,
when they share at least ``min_terms`` terms that no other event in the window uses, at least one
of them ``strong``: a count of things ("13 packages"), a name of two or more capitalised words
in an excerpt ("Air Force", "Cloud One"; added 2026-12-02), a name written with inner capitals,
digits or dots ("NuGet", "Q-Dir", "DesktopOK", "Hex.pm"), a CVE, or a catalog organisation or
threat actor. Ordinary words count only when they are exclusive to the two. Records that name
CVEs never join an event whose records name only other CVEs. Attacker claims and structured
entries (which have fixed templates) are never compared this way, and neither is a list story
(``is_list``: "CISA Adds 10 Known Exploited Vulnerabilities to Catalog", "U.S. CISA adds HPE,
Danfoss, Mitel MiCollab, and Vates Xen Orchestra flaws"): one item of a list, such as Mitel's
exploited MiCollab flaws, is a narrower event than the list.
"""

import re
from collections import Counter
from dataclasses import dataclass
from datetime import timedelta
from functools import lru_cache

from compromised import catalog
from compromised.pipeline import classifier
from compromised.records import SourceRecord

STOPWORDS = frozenset(
    [
        "the",
        "and",
        "for",
        "with",
        "from",
        "that",
        "this",
        "into",
        "over",
        "after",
        "before",
        "about",
        "their",
        "they",
        "them",
        "have",
        "has",
        "had",
        "was",
        "were",
        "are",
        "been",
        "being",
        "will",
        "would",
        "could",
        "should",
        "can",
        "may",
        "might",
        "its",
        "it's",
        "not",
        "but",
        "also",
        "than",
        "then",
        "there",
        "here",
        "what",
        "which",
        "while",
        "when",
        "where",
        "who",
        "whom",
        "whose",
        "why",
        "how",
        "all",
        "any",
        "some",
        "more",
        "most",
        "other",
        "such",
        "only",
        "own",
        "same",
        "very",
        "just",
        "under",
        "across",
        "between",
        "during",
        "against",
        "without",
        "within",
        "upon",
        "onto",
        "via",
        "per",
        "new",
        "says",
        "said",
        "say",
        "report",
        "reports",
        "reported",
        "security",
        "cyber",
        "cybersecurity",
        "attack",
        "attacks",
        "attackers",
        "hackers",
        "hacker",
        "threat",
        "threats",
        "actor",
        "actors",
        "data",
        "company",
        "companies",
        "researchers",
        "researcher",
        "users",
        "user",
        "flaw",
        "flaws",
        "vulnerability",
        "vulnerabilities",
        "malware",
        "campaign",
        "including",
        "include",
        "includes",
        "used",
        "using",
        "use",
        "uses",
        "one",
        "two",
        "three",
        "first",
        "second",
        "last",
        "week",
        "weeks",
        "day",
        "days",
        "month",
        "months",
        "year",
        "years",
        "time",
        "times",
        "today",
        "yesterday",
        "now",
        "still",
        "even",
    ]
)
COUNTED = re.compile(
    r"\b(?P<n>\d{1,3}(?:,\d{3})*|\d+(?:\.\d+)?[km]?)\+?\s+(?:[a-z][\w-]*\s+){0,2}"
    r"(?P<noun>[a-z][\w-]*s)\b",
    re.IGNORECASE,
)
TOKEN = re.compile(r"[A-Za-z0-9][\w.+-]*[A-Za-z0-9+]|[A-Za-z0-9]")
YEAR = re.compile(r"(?:19|20)\d\d")


@dataclass(frozen=True)
class Rule:
    min_terms: int = 3
    window: timedelta = timedelta(hours=72)


@dataclass(frozen=True)
class Terms:
    all: frozenset[str]
    strong: frozenset[str]


def comparable_source(source_id: str) -> bool:
    """Only reports written by a publisher: never an attacker's claim or a structured entry."""
    return classifier.source_prior(source_id) in {"press", "research", "advisory"} and (
        source_id != "msrc-update-guide"
    )


def comparable(record: SourceRecord) -> bool:
    return comparable_source(record.source_id)


def terms(record: SourceRecord) -> Terms:
    return _terms(record.headline, record.excerpt, tuple(record.cves))


@lru_cache(maxsize=4096)
def _terms(headline: str, excerpt: str, cves: tuple[str, ...]) -> Terms:
    # A publisher naming itself ("Cisco Talos is tracking ...") says nothing about the story.
    headline, excerpt = _without_publishers(headline), _without_publishers(excerpt)
    text = f"{headline}\n{excerpt}".replace("’", "'")
    words: set[str] = set()
    strong: set[str] = set()
    for match in TOKEN.finditer(text):
        token = match.group(0).strip(".")
        low = token.casefold()
        if len(low) < 3 or low in STOPWORDS or YEAR.fullmatch(low):
            continue
        if re.fullmatch(r"\d+(?:\.\d+)?", low):
            continue
        words.add(low)
        if re.search(r"[a-z][A-Z]|[A-Za-z]\d|\d[A-Za-z]|[A-Za-z]\.[A-Za-z]|[A-Za-z]-[A-Z]", token):
            strong.add(low)
    for match in COUNTED.finditer(text):
        n = match.group("n").replace(",", "")
        if YEAR.fullmatch(n) or match.group("noun").casefold() in STOPWORDS:
            continue
        phrase = f"#{n} {match.group('noun').casefold()}"
        words.add(phrase)
        strong.add(phrase)
    for cve in cves:
        words.add(cve.casefold())
        strong.add(cve.casefold())
    # Two or more capitalised words in a row inside the excerpt's running text are a name
    # ("Air Force", "Cloud One"); headlines are title case, so only the excerpt is read.
    for match in NAME_PHRASE.finditer(excerpt.replace("’", "'")):
        phrase = match.group(0).casefold()
        if phrase.split()[0] not in STOPWORDS and not _publisher_name(phrase):
            words.add(phrase)
            strong.add(phrase)
    cat = catalog.load()
    for _, start, end in cat.matches_in(text):
        name = text[start:end].casefold()
        words.add(name)
        strong.add(name)
    for actor in cat.actors_in(text):
        words.add(actor.name.casefold())
        strong.add(actor.name.casefold())
    return Terms(all=frozenset(words), strong=frozenset(strong))


@lru_cache(maxsize=1)
def _publisher_names() -> frozenset[str]:
    from compromised import sources

    return frozenset(s.name.casefold() for s in sources.REGISTRY)


@lru_cache(maxsize=1)
def _publisher_pattern() -> re.Pattern[str]:
    names = sorted(_publisher_names(), key=len, reverse=True)
    return re.compile(r"(?i)\b(?:" + "|".join(re.escape(n) for n in names) + r")\b")


def _without_publishers(text: str) -> str:
    return _publisher_pattern().sub(" ", text)


def _publisher_name(phrase: str) -> bool:
    """A publisher naming itself ("Cisco Talos discovered ...") says nothing about the story."""
    return any(phrase in name or name in phrase for name in _publisher_names())


NAME_PHRASE = re.compile(r"(?<![\w.])[A-Z][a-z]+(?: [A-Z][a-z]+)+(?![\w])")
LISTED = re.compile(
    r"\b(?P<n>\d{1,3}(?:,\d{3})*)\+? (?:[\w-]+ ){0,3}(?:vulnerabilities|flaws|bugs|zero-days|cves)\b",
    re.IGNORECASE,
)
# "HPE, Danfoss, Mitel MiCollab, and Vates Xen Orchestra": three or more names in a row.
_N = r"[A-Z][\w.&-]*(?: [A-Z][\w.&-]*){0,3}"
ENUMERATION = re.compile(rf"{_N}, {_N},? (?:and|&) {_N}")


# "U.S. CISA adds Drupal Core and GeoServer flaws to its Known Exploited Vulnerabilities catalog":
# a list of the day's additions, whatever their number.
CISA_ADDS = re.compile(r"(?i)\bCISA adds\b")


@lru_cache(maxsize=4096)
def _is_list(headline: str) -> bool:
    names = {entry.key for entry, _, _ in catalog.load().matches_in(headline)}
    counted = [int(m["n"].replace(",", "")) for m in LISTED.finditer(headline)]
    return (
        len(names) >= 3
        or any(n >= 3 for n in counted)
        or bool(ENUMERATION.search(headline))
        or bool(CISA_ADDS.search(headline))
    )


def names_several_products(record: SourceRecord) -> bool:
    """A headline listing several products ("CISA adds Drupal Core and GeoServer flaws", three
    catalog names, three names in a row); "Patches 3 Security Flaws" in one product is not."""
    headline = record.headline
    names = {entry.key for entry, _, _ in catalog.load().matches_in(headline)}
    return len(names) >= 3 or bool(ENUMERATION.search(headline)) or bool(CISA_ADDS.search(headline))


def is_list(record: SourceRecord) -> bool:
    """A headline about several products or flaws at once: three or more catalog names, three
    or more names in a row, or a count of three or more flaws."""
    return _is_list(record.headline)


def best_match(
    record: SourceRecord, near: list[tuple[int, SourceRecord]], rule: Rule
) -> tuple[int, frozenset[str]] | None:
    """The event among ``near`` (event id, record) that ``record`` shares the most distinctive
    terms with, and those terms; None when no event reaches the rule (module doc). A term is
    distinctive when exactly one event in ``near`` uses it."""
    if not comparable(record) or is_list(record):
        return None
    mine = terms(record)
    by_event: dict[int, list[SourceRecord]] = {}
    for event_id, other in near:
        by_event.setdefault(event_id, []).append(other)
    used: dict[int, Terms] = {}
    events_using: Counter[str] = Counter()
    for event_id, records in by_event.items():
        found = [terms(r) for r in records if comparable(r)]
        union = Terms(
            all=frozenset().union(*(t.all for t in found)),
            strong=frozenset().union(*(t.strong for t in found)),
        )
        used[event_id] = union
        events_using.update(union.all & mine.all)
    best: tuple[int, frozenset[str]] | None = None
    for event_id, theirs in used.items():
        records = by_event[event_id]
        if any(is_list(r) for r in records) or _conflicting_cves(record, records):
            continue
        if not any(r.source_id != record.source_id and comparable(r) for r in records):
            continue
        exclusive = frozenset(t for t in mine.all & theirs.all if events_using[t] == 1)
        if len(exclusive) < rule.min_terms or not exclusive & (mine.strong | theirs.strong):
            continue
        if best is None or len(exclusive) > len(best[1]):
            best = (event_id, exclusive)
    return best


def _conflicting_cves(record: SourceRecord, candidate: list[SourceRecord]) -> bool:
    theirs = {c for r in candidate for c in r.cves}
    return bool(record.cves) and bool(theirs) and not (set(record.cves) & theirs)
