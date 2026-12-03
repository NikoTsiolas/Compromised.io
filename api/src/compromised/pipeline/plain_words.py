"""Plain words, by fixed rules, for entries of CISA's catalog of exploited flaws (overnight audit
2026-12-02, findings 3 and 22).

The publisher's headline stays the title, and the source's own advice is kept word for word; these
sentences are shown beside them for a reader who does not follow security, and work with no model:

- ``summary``: "Attackers are already using <a timing flaw> in <product>, made by <maker>. CISA
  added it to its list of exploited flaws on <date>." The kind of flaw comes from ``WEAKNESSES``,
  a fixed list of the weakness classes CISA's names use; one not on the list reads "a security
  flaw".
- ``action``: CISA's required action ("Apply mitigations in accordance with vendor instructions
  ...") as "Install the latest <product> update from <maker>, or follow its advice if there is no
  update yet. If neither exists, stop using it until there is."

What the rules cannot do: say what the flaw lets an attacker do beyond its class, tell whether
the product is on a reader's phone or only on company servers, or reword press stories. Those
need the model (the enricher's summary, labelled as AI) and are left to it.
"""

import re
from datetime import date

# (pattern on CISA's weakness name, plain words). First match wins; more specific first.
WEAKNESSES: tuple[tuple[re.Pattern[str], str], ...] = tuple(
    (re.compile(p, re.IGNORECASE), words)
    for p, words in (
        (r"time-of-check|toctou|race condition", "a timing flaw"),
        (
            r"os command injection|command injection",
            "a flaw that lets attackers run their own commands",
        ),
        (
            (
                r"remote code execution|code injection|deserialization|unsafe reflection"
                r"|code execution"
            ),
            "a flaw that lets attackers run their own code",
        ),
        (
            (
                r"use[- ]after[- ]free|out[- ]of[- ]bounds|buffer overflow|heap|memory corruption"
                r"|type confusion|integer overflow"
            ),
            "a memory flaw that can let attackers run their own code",
        ),
        (
            r"path traversal|directory traversal",
            "a flaw that lets attackers reach files they should not",
        ),
        (r"unrestricted upload|file upload", "a flaw that lets attackers upload harmful files"),
        (
            r"sql injection|data query logic",
            "a flaw that lets attackers read or change its database",
        ),
        (
            r"cross[- ]site scripting|xss|encoding or escaping of output",
            "a flaw that lets attackers run scripts in someone's browser",
        ),
        (
            r"cross[- ]site request forgery|csrf",
            "a flaw that tricks a signed-in user into actions they did not choose",
        ),
        (
            r"server[- ]side request forgery|ssrf|xml external entity",
            "a flaw that lets attackers make the server reach places it should not",
        ),
        (
            (
                r"hard[- ]coded credentials|single-factor|authentication bypass"
                r"|missing authentication|improper authentication"
            ),
            "a flaw that lets attackers get in without signing in properly",
        ),
        (
            (
                r"privilege escalation|elevation of privilege|incorrect permission|incorrect"
                r" authorization|improper access control|improper privilege"
            ),
            "a flaw that lets attackers take more control than they should have",
        ),
        (
            r"information disclosure|exposure of sensitive|sensitive information",
            "a flaw that can expose information that should stay private",
        ),
        (
            r"missing user interaction|unsafe action",
            "a flaw that lets a harmful action happen without asking the user",
        ),
        (
            r"security feature bypass|protection mechanism failure",
            "a flaw that gets around a built-in protection",
        ),
        (r"denial of service|resource exhaustion", "a flaw that lets attackers crash it"),
        (
            r"open redirect|url redirection",
            "a flaw that sends people to a harmful site from a trusted link",
        ),
        (
            r"improper input validation|improper validation",
            "a flaw in how it checks what it is sent",
        ),
    )
)

CISA_STOCK_ACTION = re.compile(r"^apply mitigations\b|\bvendor instructions\b", re.IGNORECASE)
MONTHS = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
]


def weakness(name: str) -> str | None:
    """The plain words for a CISA weakness class, or None when it is not on the list."""
    for pattern, words in WEAKNESSES:
        if pattern.search(name or ""):
            return words
    return None


def _day(value) -> str | None:
    try:
        d = date.fromisoformat(str(value))
    except ValueError:
        return None
    return f"{d.day} {MONTHS[d.month - 1]} {d.year}"


def _catalog_record(records):
    return next((r for r in records if r.source_id == "cisa-kev"), None)


def _names(metadata) -> tuple[str, str] | None:
    vendor = str(metadata.get("vendor") or "").strip()
    product = str(metadata.get("product") or "").strip()
    if not vendor:
        return None
    if not product or product.casefold() == "multiple products":
        return f"several {vendor} products", vendor
    # "Core" by Drupal is "Drupal Core" (pipeline.extractor.structured_name).
    from compromised.pipeline.extractor import reader_name, structured_name

    return reader_name(structured_name(product, vendor)), vendor


def summary(records) -> str | None:
    """A plain sentence for an entry of CISA's catalog, or None for anything else."""
    record = _catalog_record(records)
    if record is None:
        return None
    metadata = record.metadata or {}
    names = _names(metadata)
    if names is None:
        return None
    product, vendor = names
    flaw = weakness(record.headline) or "a security flaw"
    made_by = (
        ""
        if product.startswith(("several ", f"{vendor} ")) or product == vendor
        else (f", made by {vendor}")
    )
    text = f"Attackers are already using {flaw} in {product}{made_by}."
    added = _day(metadata.get("date_added"))
    if added:
        text += f" CISA added it to its list of exploited flaws on {added}."
    return text


def action(records) -> str | None:
    """CISA's stock required action in plain words, or None when there is none."""
    record = _catalog_record(records)
    if record is None:
        return None
    metadata = record.metadata or {}
    required = str(metadata.get("required_action") or "")
    names = _names(metadata)
    if names is None or not CISA_STOCK_ACTION.search(required):
        return None
    product, vendor = names
    if product.startswith("Google Chrome and other"):
        return (
            "Update Google Chrome, Microsoft Edge and any other Chromium-based browser to its"
            " latest version; each browser updates itself when it is restarted."
        )
    if product.startswith("several "):
        update = f"Install the latest updates for {vendor} products"
    else:
        update = f"Install the latest {product} update from {vendor}"
    return (
        f"{update}, or follow its advice if there is no update yet. If neither exists, stop using"
        " it until there is."
    )
