"""Attacker claims relayed by Ransomware.live: which claimed names are placeholders, how a claimed
name is shown, and when two claims name one victim (overnight audit 2026-12-02, finding 4).

- ``clean_victim``: the name without what leak sites append to it: a ticker or web address in
  brackets ("(NASDAQ: MPWR, mps.com)"), a trailing web address, or an acronym glued to the last
  word ("CompanyTACORP" becomes "Company TACORP").
- A bare web address ("acme-industries.com") is how leak sites often name a victim: it is kept.
- ``is_placeholder``: a name that names nobody: a numbered stand-in ("Company #286"), a test or
  "coming soon" entry, an unknown or masked name ("A**** S***"), or
  punctuation. Such a claim is not stored, and one stored before this rule is not an incident.
- ``same_victim``: two claims by one group name one victim when their cleaned names are equal or
  one is the start of the other, word for word, with at least two words in common ("Thomas More
  University" and "Thomas More University of Applied Sciences"), within ``WINDOW``.
"""

import re
from datetime import timedelta

WINDOW = timedelta(days=14)
TITLE = "{group} claims {victim} as a ransomware victim"

_DOMAIN = r"(?i:[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,24})"
# "(NASDAQ: MPWR, mps.com)", "(NYSE: X)", "(acme.com)": a stock ticker or a web address in brackets.
_BRACKETED_EXTRA = re.compile(
    rf"\s*\((?=[^)]*(?:\b[A-Z]{{2,10}}:\s*[A-Z.]{{1,6}}\b|{_DOMAIN}))[^)]*\)"
)
_TRAILING_DOMAIN = re.compile(rf"\s*(?:[-–|/]\s*)?\b{_DOMAIN}\s*$")
_GLUED_ACRONYM = re.compile(r"(?<=[a-z])(?=[A-Z]{3,}\b)")

_NUMBERED = re.compile(
    r"^(?:company|victim|client|customer|target|org(?:ani[sz]ation)?|entity|firm)\s*(?:#|no\.?)?\s*\d+$",
    re.IGNORECASE,
)
_STAND_IN = re.compile(
    r"\b(?:coming soon|test|testing|example|lorem ipsum|placeholder|redacted|tba|tbd|to be"
    r" announced|unknown|n/a|none)\b",
    re.IGNORECASE,
)
_ONLY_DOMAIN = re.compile(rf"^{_DOMAIN}$")


def clean_victim(name: str) -> str:
    text = " ".join((name or "").split())
    text = _BRACKETED_EXTRA.sub("", text)
    if not _ONLY_DOMAIN.match(text):
        text = _TRAILING_DOMAIN.sub("", text)
    text = _GLUED_ACRONYM.sub(" ", text)
    return " ".join(text.split()).strip(" -–|/")


def is_placeholder(name: str) -> bool:
    raw = " ".join((name or "").split())
    if _STAND_IN.search(raw) and len(_letters(_STAND_IN.sub("", raw))) <= 7:
        # "Coming Soon .... (test.org)", "Test Company", "Unknown": nothing but stand-in words
        return True
    text = clean_victim(raw)
    if len(_letters(text)) < 2 or _NUMBERED.match(text) or _fragment(text):
        return True
    return text.count("*") >= 2 and text.count("*") * 3 >= len(text.replace(" ", ""))


# Lowercase words a real name may contain ("University of Applied Sciences", "Banco do Brasil").
_CONNECTORS = frozenset(
    [
        "of",
        "and",
        "the",
        "de",
        "du",
        "des",
        "der",
        "den",
        "di",
        "da",
        "do",
        "dos",
        "das",
        "del",
        "della",
        "la",
        "le",
        "les",
        "y",
        "e",
        "et",
        "und",
        "für",
        "van",
        "von",
        "zu",
        "am",
        "im",
        "an",
        "a",
        "&",
        "s.a.",
        "s.p.a.",
        "inc.",
        "ltd.",
        "llc",
        "gmbh",
    ]
)


def _fragment(text: str) -> bool:
    """A sentence fragment, not a name: it ends on a lowercase word that is not a connector or a
    web address ("Dirjen Imigrasi Hendarsam Marantoko membantah", "... denies", 2026-12-03 #194)."""
    words = text.split()
    last = words[-1] if words else ""
    return (
        len(words) >= 3
        and last.isalpha()
        and last.islower()
        and len(last) >= 4
        and last not in _CONNECTORS
    )


def _letters(text: str) -> str:
    return re.sub(r"[^A-Za-z]", "", text)


def _words(name: str) -> list[str]:
    return [w for w in re.split(r"[^\w]+", clean_victim(name).casefold()) if w]


def same_victim(a: str, b: str) -> bool:
    x, y = _words(a), _words(b)
    if not x or not y:
        return False
    shorter, longer = (x, y) if len(x) <= len(y) else (y, x)
    return len(shorter) >= 2 and longer[: len(shorter)] == shorter


def title_for(group: str, victim: str) -> str:
    return TITLE.format(group=group, victim=clean_victim(victim))
