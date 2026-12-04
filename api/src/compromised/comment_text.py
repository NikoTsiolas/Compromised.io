"""What a comment may say (docs/api-comments.md, section 3).

Niko's rules, 2026-12-03: "we should have no links at all" and "absolutely no personal details".
A comment is plain text. It is refused, with a plain reason, when it holds a link or anything
that reads as one (a bare domain, "example dot com", "example[.]com", an address spelled out one
letter at a time), an email address or an @ name, a phone number or any other long number, a
home address, a postcode, an account or wallet number, or a request to be contacted. Hidden and
control characters are refused outright, so nothing can be slipped between the letters.

These rules are public (the repository is), so they are written to hold when they are read: the
text is checked after folding look-alike characters, full-width forms and spelled-out digits to
their plain forms, and the filter errs toward refusing. A refused comment is not stored. What the
filter cannot catch (a name, a story that identifies someone) is why every comment is also held
until Niko approves it (compromised.moderate).

Comment text is untrusted. It is never given to the AI, never used for verdicts, scores, matching
or search, and is returned as plain text that the web app must show as text only.
"""

import re
import unicodedata
from dataclasses import dataclass

MAX_LENGTH = 1000
MAX_LINES = 20

REASONS = {
    "empty": "Write something before posting.",
    "length": f"Keep a comment to {MAX_LENGTH} characters and {MAX_LINES} lines.",
    "hidden": "Remove the hidden or special characters and try again.",
    "markup": "Comments are plain text: no HTML, formatting code or link markup.",
    "link": (
        "Comments can't include links or web addresses, even written out like “example dot com”."
    ),
    "email": "Comments can't include email addresses or @ names.",
    "number": (
        "Comments can't include phone numbers or other long numbers. Dates, CVE numbers and"
        " amounts like 1,200,000 are fine."
    ),
    "personal": (
        "Comments can't include personal details: no home addresses, postcodes, account or"
        " wallet numbers, and no asking people to contact you."
    ),
}


@dataclass(frozen=True)
class Refusal:
    rule: str
    reason: str


def _refuse(rule: str) -> Refusal:
    return Refusal(rule, REASONS[rule])


def tidy(text: str) -> str:
    """The text as stored: line endings made \\n, tabs and runs of spaces made one space, spaces
    at line ends and the text's ends dropped, at most one blank line in a row."""
    text = text.replace("\r\n", "\n").replace("\r", "\n").replace("\t", " ")
    lines = [" ".join(line.split()) for line in text.split("\n")]
    out = re.sub(r"\n{3,}", "\n\n", "\n".join(lines))
    return out.strip()


def check(text: str) -> Refusal | None:
    """None when ``text`` may be posted, else the first rule it breaks."""
    if any(_hidden(ch) for ch in text):
        return _refuse("hidden")
    text = tidy(text)
    if not text:
        return _refuse("empty")
    if len(text) > MAX_LENGTH or text.count("\n") + 1 > MAX_LINES:
        return _refuse("length")
    folded = fold(text)
    for rule, test in (
        ("markup", _markup),
        ("email", _email),
        ("link", _link),
        ("number", _number),
        ("personal", _personal),
    ):
        if test(folded):
            return _refuse(rule)
    return None


# --- folding -------------------------------------------------------------------------------------


def _hidden(ch: str) -> bool:
    """Control and format characters (zero-width spaces, direction overrides, soft hyphens),
    except the line breaks and tabs tidy() handles."""
    if ch in "\n\r\t":
        return False
    return unicodedata.category(ch) in {"Cc", "Cf", "Co", "Cs", "Cn"}


# Letters from other scripts that look like Latin ones ("exаmple" with a Cyrillic а).
LOOK_ALIKES = str.maketrans(
    {
        "а": "a", "в": "b", "е": "e", "ё": "e", "к": "k", "м": "m", "н": "h", "о": "o",
        "р": "p", "с": "c", "т": "t", "у": "y", "х": "x", "і": "i", "ї": "i", "ј": "j",
        "ѕ": "s", "ԁ": "d", "ӏ": "l", "ɡ": "g", "α": "a", "β": "b", "ε": "e", "η": "n",
        "ι": "i", "κ": "k", "ν": "v", "ο": "o", "ρ": "p", "τ": "t", "υ": "u", "χ": "x",
        "ω": "w", "ℓ": "l",
        # Full stops of other scripts.
        "。": ".", "｡": ".", "․": ".", "‧": ".", "·": ".", "•": ".",
    }
)  # fmt: skip

NUMBER_WORDS = {
    "zero": "0", "oh": "0", "one": "1", "two": "2", "three": "3", "four": "4", "five": "5",
    "six": "6", "seven": "7", "eight": "8", "nine": "9",
}  # fmt: skip


def fold(text: str) -> str:
    """The text in plain lower-case Latin letters and ASCII digits and punctuation, with letters
    spelled out one at a time ("e x a m p l e") joined up."""
    text = unicodedata.normalize("NFKC", text).casefold().translate(LOOK_ALIKES)
    text = "".join(
        ch for ch in unicodedata.normalize("NFKD", text) if not unicodedata.combining(ch)
    )
    # "e x a m p l e . c o m", "w w w", "0 7 7 0 0 9": three or more single characters each
    # separated by one space are read as one word.
    return re.sub(r"(?<!\S)((?:\S ){2,}\S)(?!\S)", lambda m: m.group(1).replace(" ", ""), text)


# --- links ---------------------------------------------------------------------------------------

# Top-level domains read after a written-out or spaced dot ("example dot com", "example . io").
# Short ones that are also everyday words ("is", "it", "to", "me", "no", "at", "in", ...) are
# left out here; written as part of a domain ("example.me") they are still refused below.
LOOSE_TLDS = (
    "com|net|org|info|biz|xyz|top|site|online|store|shop|app|dev|io|co|uk|de|ru|cn|ly|gg|tv|cc"
    "|ws|su|tk|ml|ga|cf|gq|sh|ai|fm|ee|eu|fr|nl|ca|au|es|ch|se|pl|cz|ua|jp|kr|br|mx|ar|za|nz|ie"
    "|ir|tr|pk|ng|ke|vn|th|ph|sg|hk|tw|gov|edu|mil|int|onion|link|club|live|news|zip|mov|page"
    "|blog|cloud|tech|space|website|icu|vip|pro|tel|mobi|name|email|me|to|is|it|in|us|at|be|no"
)
LOOSE_TLD_WORDS = frozenset(LOOSE_TLDS.split("|")) - {
    "me", "to", "is", "it", "in", "us", "at", "be", "no",
}  # fmt: skip
TIGHT_TLDS = frozenset(LOOSE_TLDS.split("|")) | frozenset(
    [
        "asia",
        "cat",
        "coop",
        "jobs",
        "museum",
        "travel",
        "xxx",
        "art",
        "bank",
        "bet",
        "bid",
        "buzz",
        "cam",
        "click",
        "cyou",
        "digital",
        "fun",
        "game",
        "guru",
        "host",
        "inc",
        "ink",
        "lat",
        "lol",
        "love",
        "ltd",
        "men",
        "monster",
        "network",
        "one",
        "ooo",
        "party",
        "pics",
        "pw",
        "quest",
        "rest",
        "run",
        "sbs",
        "social",
        "software",
        "stream",
        "support",
        "systems",
        "today",
        "tokyo",
        "uno",
        "win",
        "work",
        "world",
        "wtf",
        "wang",
        "xin",
        "ovh",
        "im",
        "ac",
        "ad",
        "ag",
        "am",
        "as",
        "bz",
        "cx",
        "dj",
        "gl",
        "gs",
        "ht",
        "la",
        "lc",
        "li",
        "lu",
        "md",
        "ms",
        "mu",
        "nu",
        "pe",
        "pw",
        "re",
        "rs",
        "sc",
        "so",
        "st",
        "tc",
        "tf",
        "tl",
        "vc",
        "vg",
        "vu",
        "cl",
        "co",
        "gd",
        "sx",
        "ly",
        "ro",
        "hu",
        "gr",
        "pt",
        "dk",
        "fi",
        "il",
        "my",
        "id",
        "kz",
        "by",
        "lt",
        "lv",
        "sk",
        "si",
        "hr",
        "bg",
        "ba",
        "mk",
        "al",
        "ge",
        "az",
        "uz",
        "tj",
        "kg",
        "mn",
        "np",
        "lk",
        "bd",
        "eg",
        "ma",
        "tn",
        "dz",
        "gh",
        "tz",
        "ug",
        "zw",
        "zm",
        "rw",
        "et",
        "cu",
        "do",
        "pr",
        "py",
        "uy",
        "bo",
        "ec",
        "ve",
        "gt",
        "hn",
        "ni",
        "sv",
        "cr",
        "pa",
        "jm",
        "tt",
        "bs",
        "bb",
        "ag",
        "ky",
        "bm",
        "fj",
        "pg",
        "ws",
        "to",
        "nr",
        "ki",
        "fm",
        "mh",
        "pw",
    ]
)
LABEL = r"[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?"
SCHEME = re.compile(
    r"\b(?:https?|hxxps?|h\*\*ps?|ftp|sftp|magnet|mailto|javascript|data|file|ipfs|tg|irc)\b"
    r"\s*(?::|colon)|\b(?:https?|hxxps?)\b|[a-z][a-z0-9+.-]{1,15}://"
)
WWW = re.compile(r"\bw{3}\b|\bw{3}\d?\.")
SLASHES = re.compile(r"\b(?:colon\s+)?slash\s+slash\b|\bforward\s+slash\b|:\s*/\s*/")
TIGHT_DOMAIN = re.compile(
    rf"\b{LABEL}(?:\.|\s*(?:\[\.\]|\(\.\)|\{{\.\}})\s*)(?P<tld>[a-z]{{2,24}})\b"
)
LOOSE_DOMAIN = re.compile(
    rf"\b{LABEL}\s*(?:\s\.|\[\s*(?:dot|\.)\s*\]|\(\s*(?:dot|\.)\s*\)|\{{\s*(?:dot|\.)\s*\}}"
    r"|<\s*dot\s*>|\s(?:dot|period|punkt|point)\s)\s*(?P<tld>[a-z]{2,24})\b"
)
DOT_HINT = re.compile(
    r"\b(?:put|add|insert|with|use|type)\s+(?:an?\s+|the\s+)?(?:dot|period|full stop|point)\b"
    r"|\b(?:dot|period)\s+(?:before|between|after|instead)\b"
    rf"|\bdot\s*(?:{'|'.join(sorted(LOOSE_TLD_WORDS))})\b"
)
IP_ADDRESS = re.compile(r"\b\d{1,3}(?:\s*\.\s*\d{1,3}){3}\b")


def _link(f: str) -> bool:
    if SCHEME.search(f) or WWW.search(f) or SLASHES.search(f) or DOT_HINT.search(f):
        return True
    if IP_ADDRESS.search(f) or ".onion" in f:
        return True
    for m in TIGHT_DOMAIN.finditer(f):
        tld = m.group("tld")
        # "example.com", "bit.ly", "t.me". A sentence that runs on after a full stop with no
        # space ("done.the") is not refused unless its next word is also a domain ending.
        if tld in TIGHT_TLDS or (len(tld) == 2 and "." in m.group(0)):
            return True
    return any(m.group("tld") in LOOSE_TLD_WORDS for m in LOOSE_DOMAIN.finditer(f))


# --- email addresses and @ names -----------------------------------------------------------------

# "name (at) example", "name [at] example". "name at example dot com" is refused as a link.
AT_WORD = re.compile(r"[\[\(\{<]\s*at\s*[\]\)\}>]")


def _email(f: str) -> bool:
    return "@" in f or bool(AT_WORD.search(f))


# --- phone numbers and long numbers ------------------------------------------------------------

ALLOWED_NUMBERS = [
    re.compile(r"\bcve-\d{4}-\d{4,7}\b"),  # CVE identifiers
    re.compile(r"\b(?:19|20)\d{2}-\d{1,2}-\d{1,2}\b"),  # dates, 2026-12-03
    re.compile(r"\b\d{1,2}[/.]\d{1,2}[/.](?:19|20)?\d{2}\b"),  # dates, 03/12/2026
    re.compile(r"\b\d{1,3}(?:,\d{3})+(?:\.\d+)?\b"),  # amounts, 1,200,000
]
# Versions ("4.2.1", "Chrome 120.0.6099.109"): two to four dotted parts, one of them at most two
# digits long. "555.123.4567" has no short part and stays a phone number.
VERSION = re.compile(r"(?<![\d+.])v?\d{1,4}(?:\.\d{1,4}){1,3}(?![\d.])")
LONG_NUMBER = re.compile(r"(?:\d[\s().+/\-]*){7,}")


def _number(f: str) -> bool:
    # "five5five1two3": digits and number words run together are split apart, then the words
    # read as digits ("five five five one two three four" is a phone number too).
    f = re.sub(r"(?<=\d)(?=[a-z])|(?<=[a-z])(?=\d)", " ", f)
    words = "|".join(NUMBER_WORDS)
    f = re.sub(rf"\b(?:{words})\b", lambda m: NUMBER_WORDS[m.group(0)], f)
    for allowed in ALLOWED_NUMBERS:
        f = allowed.sub(" ", f)
    f = VERSION.sub(
        lambda m: " " if min(map(len, m.group(0).lstrip("v").split("."))) <= 2 else m.group(0), f
    )
    return bool(LONG_NUMBER.search(f))


# --- other personal details ------------------------------------------------------------------------

STREET = (
    r"street|st|road|rd|avenue|ave|lane|ln|drive|dr|boulevard|blvd|way|close|court|ct|place|pl"
    r"|terrace|crescent|square|sq|gardens|grove|strasse|straße|rue|via|calle|weg|laan|gade"
)
CONTACT_APPS = (
    r"whatsapp|telegram|signal|discord|snapchat|snap|insta|instagram|ig|wechat|kik|skype|session"
    r"|threema|viber|facebook|fb|messenger|twitter|x|tiktok|reddit|linkedin|matrix|mastodon"
)
PERSONAL = [
    # A home address: "42 Acacia Avenue", "I live at ...", "my address".
    re.compile(rf"\b\d{{1,5}}[a-z]?\s+(?:[a-z'-]+\s+){{1,3}}(?:{STREET})\b"),
    re.compile(r"\bi live (?:at|on)\b"),
    # A UK postcode ("SW1A 1AA"); US ZIP codes are caught with other long numbers only when
    # they are long enough, so a bare five-digit number is allowed.
    re.compile(r"\b[a-z]{1,2}\d[a-z\d]?\s*\d[a-z]{2}\b"),
    # An IBAN, a crypto wallet, a key or token: a long run of letters mixed with digits.
    re.compile(r"\b[a-z]{2}\d{2}(?:\s?[a-z0-9]{4}){3,8}\b"),
    re.compile(r"\b0x[0-9a-f]{16,}\b"),
    re.compile(r"\b(?=[a-z0-9]*\d)(?=[a-z0-9]*[a-z])[a-z0-9]{25,}\b"),
    # Asking to be contacted, or giving a way to be.
    re.compile(
        rf"\b(?:dm|pm|message|msg|text|call|ring|phone|email|e-mail|mail|contact|reach|ping"
        rf"|add|follow|find|hit up|write to|{CONTACT_APPS})\s+me\b"
    ),
    re.compile(rf"\bme (?:on|at|via) (?:{CONTACT_APPS})\b"),
    re.compile(
        r"\bmy (?:address|home address|email|e-mail|mail|number|phone|mobile|cell|handle"
        rf"|username|user name|profile|account name|{CONTACT_APPS})\b"
    ),
]


def _personal(f: str) -> bool:
    return any(p.search(f) for p in PERSONAL)


# --- markup --------------------------------------------------------------------------------------

MARKUP = re.compile(
    r"<\s*/?\s*[a-z!?]|&(?:#\d+|#x[0-9a-f]+|[a-z]+);|\]\s*\(|\[[^\]]{0,80}\]\s*:\s*\S"
    r"|\{\{|\}\}|\$\{|javascript\s*:"
)


def _markup(f: str) -> bool:
    return bool(MARKUP.search(f))
