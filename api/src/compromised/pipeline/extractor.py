"""Entity extractor: which organization or product a source record is about.

Order of evidence, first hit wins:
1. Structured fields a source adapter put in the record's metadata: ``victim`` (ransomware
   claims), or ``product`` / ``vendor`` (CISA KEV, MSRC). Adapters are #4; these are the keys
   they should fill.
2. The Ransomware.live headline template "<group> has just published a new victim : <victim>".
3. The curated alias dictionary (data/catalog.json), matched against the headline.
4. A publisher's own entity tag (feed <category>) that appears verbatim in the headline.
5. A headline that opens with "<Name> says / confirms / discloses / warns ...".
Otherwise the organization is unknown (None). Threat actors and reporters are never returned.

Confidence (#21). A match is "strong" when the organisation is the one hit, as far as rules can
tell, and "weak" when the record names it only incidentally. A weak match is kept only when no
strong one exists; the incident is then named by its publisher's headline and never counted as
that organisation being hit (pipeline.scope.organisation_hit). Weak:
- a product named as the platform of something else: followed by a word such as "utilities",
  "apps", "users", "malware", "packages" ("Q-Dir and DesktopOK Windows utilities"), or after
  "for", "on", "targeting" ("malware for Android") when no flaw word follows;
- an ambiguous catalog alias (catalog ``ambiguous_aliases``) whose vendor the record never names;
- a publisher tag that sits inside a longer name another of the publisher's tags gives ("Air
  Force Cloud One", tagged "Cloud One" and "US air Force");
- a state, province or region (catalog ``regions``: "Colorado");
- an organisation the model proposed (pipeline.scope.with_enrichment).
A round-up or newsletter post (classifier.is_roundup) names no organisation at all.
"""

import re
from dataclasses import dataclass, replace

from compromised import catalog
from compromised.pipeline import classifier
from compromised.records import SourceRecord

CLAIM_TITLE = re.compile(r"^\S+ (?P<group>.+?) has just published a new victim : (?P<victim>.+)$")
SPEAKER = re.compile(
    r"^(?P<name>[A-Z0-9][\w&.'’-]*(?: [A-Z0-9][\w&.'’-]*){0,3})"
    r" (?:says|confirms|discloses|warns|admits|reports|notifies|investigates)\b"
)
# Feed tags that name a topic, not an organization.
TOPIC_TAGS = frozenset(
    t.casefold()
    for t in ("Security", "Hacking", "News", "Breaking News", "AI", "Cybercrime", "Cyber Crime")
)


@dataclass(frozen=True)
class Affected:
    name: str
    key: str | None = None  # catalog key, when the organization is in the dictionary
    logo: str | None = None
    people_use: bool = False
    # "strong": the organisation hit, by a structured field, an attacker's claim, or a name the
    # headline makes its subject. "weak": named only incidentally (module doc); the incident is
    # then named by its publisher's headline and not counted as that organisation being hit.
    confidence: str = "strong"


# A product followed by one of these words is the platform of the thing named, not the subject.
PLATFORM_NOUNS = frozenset(
    [
        "developers",  # ".NET developers": who is targeted, not what was tampered with
        "developer",
        "utility",
        "utilities",
        "app",
        "apps",
        "application",
        "applications",
        "user",
        "users",
        "device",
        "devices",
        "machine",
        "machines",
        "system",
        "systems",
        "server",
        "servers",
        "pc",
        "pcs",
        "computer",
        "computers",
        "tool",
        "tools",
        "software",
        "program",
        "programs",
        "extension",
        "extensions",
        "plugin",
        "plugins",
        "add-on",
        "add-ons",
        "driver",
        "drivers",
        "game",
        "games",
        "developer",
        "developers",
        "admin",
        "admins",
        "administrators",
        "package",
        "packages",
        "repository",
        "repositories",
        "repo",
        "repos",
        "malware",
        "spyware",
        "stealer",
        "infostealer",
        "trojan",
        "trojans",
        "botnet",
        "ransomware",
        "accounts",
    ]
)
PLATFORM_BEFORE = frozenset({"for", "on", "targeting", "targets", "target", "against", "via"})
FLAW_WORDS = frozenset(
    [
        "flaw",
        "flaws",
        "vulnerability",
        "vulnerabilities",
        "bug",
        "bugs",
        "zero-day",
        "zero-days",
        "0-day",
        "update",
        "updates",
        "patch",
        "patches",
    ]
)
WORD = re.compile(r"[\w’'.+-]+")


def extract(record: SourceRecord) -> Affected | None:
    cat = catalog.load()
    metadata = record.metadata or {}

    victim = _text(metadata.get("victim"))
    if victim:
        return _named(victim, cat)
    structured = from_structured(metadata.get("product"), metadata.get("vendor"))
    if structured:
        return structured

    claim = CLAIM_TITLE.match(record.headline)
    if claim:
        return _named(claim["victim"].strip(), cat)

    if classifier.is_roundup(record):
        return None

    weak: Affected | None = None
    headline = record.headline
    for entry, start, end in cat.matches_in(headline):
        alias = headline[start:end]
        if cat.is_ambiguous(alias) and not _vendor_named(entry, record, cat):
            weak = weak or Affected(name=alias, confidence="weak")
        elif _as_platform(headline, start, end):
            weak = weak or replace(_from_entry(entry), confidence="weak")
        else:
            return _from_entry(entry)

    tags = [str(t).strip() for t in metadata.get("categories", [])]
    for tag, start in _tags_in_headline(headline, tags, cat):
        named = _named(tag, cat)
        end = start + len(tag)
        if cat.is_region(tag) or _inside_another_tag(headline, start, tags, tag):
            weak = weak or replace(named, key=None, logo=None, confidence="weak")
        elif _as_platform(headline, start, end):
            weak = weak or replace(named, confidence="weak")
        else:
            return named

    speaker = SPEAKER.match(headline)
    if speaker and not cat.is_not_organization(speaker["name"]):
        named = _named(speaker["name"], cat)
        return replace(named, confidence="weak") if cat.is_region(speaker["name"]) else named
    return weak


def judged(name: str, record: SourceRecord) -> Affected | None:
    """An organisation proposed from outside the rules (the model, #8), held to the same guards:
    refused when it is a reporter, agency, country or threat actor or the record is a round-up,
    and always weak, so a model's guess never names an incident or counts as an organisation hit.
    """
    cat = catalog.load()
    name = name.strip()
    if not name or cat.is_not_organization(name) or classifier.is_roundup(record):
        return None
    return replace(_named(name, cat), confidence="weak")


def from_structured(product, vendor) -> Affected | None:
    """The affected product named by a structured source's product field, else its vendor
    field (CISA KEV, MSRC). Also used for the KEV history behind the widgets (#15)."""
    cat = catalog.load()
    product, vendor = _text(product), _text(vendor)
    if product and product.casefold() != "multiple products":
        # Structured product names are longer than aliases ("Juniper Session Smart
        # Conductor and Session Smart Router"), so look for an alias inside them.
        entry = cat.by_name(product) or cat.first_in(product)
        if entry:
            return _from_entry(entry)
        full = structured_name(product, vendor)
        entry = cat.by_name(full)
        if entry:
            return _from_entry(entry)
        # "Core" by Drupal is "Drupal Core", filed under Drupal's catalog entry if it has one.
        maker = cat.first_in(full)
        if maker:
            return replace(_from_entry(maker), name=full)
        return Affected(name=full)
    # CISA KEV says "Multiple Products" for several of a vendor's products: the vendor.
    if vendor:
        entry = cat.by_name(vendor) or cat.first_in(vendor)
        return _from_entry(entry) if entry else Affected(name=vendor)
    return None


def structured_name(product: str, vendor: str) -> str:
    """A structured product's name as a reader knows it: with its maker in front when the
    product field alone is a generic word or a model number ("Core", "Web Experimentation",
    "AK-SM 800A Series"), unless it already starts with the maker's name."""
    product, vendor = _text(product), _text(vendor)
    if not vendor or not product or product.casefold().startswith(vendor.casefold()):
        return product or vendor
    if catalog.load().first_in(product):
        return product  # "Juniper Session Smart Conductor ..." already names a known maker
    if product.split()[0].casefold() in {w.casefold() for w in vendor.split()}:
        # "Acme Gateway" by "Acme Systems", "MONAI Label" by "Project MONAI": already names it.
        return product
    if catalog.load().by_name(product):
        return product
    return f"{vendor} {product}"


def _text(value) -> str:
    return value.strip() if isinstance(value, str) else ""


def _named(name: str, cat: catalog.Catalog) -> Affected:
    """A name taken as a whole; it maps to a dictionary entry only on an exact alias."""
    entry = cat.by_name(name)
    return _from_entry(entry) if entry else Affected(name=name)


def _from_entry(entry: catalog.Organization) -> Affected:
    return Affected(name=entry.name, key=entry.key, logo=entry.logo, people_use=entry.people_use)


def _tags_in_headline(headline: str, tags, cat: catalog.Catalog) -> list[tuple[str, int]]:
    """Publisher tags (feed <category>) that name an organisation and appear verbatim in the
    headline, as (tag, position), earliest first and longest first at one position."""
    candidates = []
    for tag in tags:
        if (
            len(tag) < 2
            or not (tag[0].isupper() or tag[0].isdigit())
            or tag.casefold() in TOPIC_TAGS
            or cat.is_not_organization(tag)
            or any(p.search(tag) for _, p in classifier.CATEGORY_RULES)
        ):
            continue
        match = re.search(rf"(?<!\w){re.escape(tag)}(?!\w)", headline)
        if match:
            candidates.append((match.start(), -len(tag), tag))
    return [(tag, start) for start, _, tag in sorted(candidates)]


def _as_platform(headline: str, start: int, end: int) -> bool:
    """Whether the name at headline[start:end] is used as the platform of something else."""
    after = WORD.findall(headline[end:])
    before = WORD.findall(headline[:start])
    following = after[0].casefold() if after else ""
    if following in PLATFORM_NOUNS:
        return True
    return bool(before) and before[-1].casefold() in PLATFORM_BEFORE and following not in FLAW_WORDS


def _inside_another_tag(headline: str, start: int, tags, tag: str) -> bool:
    """Whether the two words just before the tag in the headline end another, longer tag of the
    publisher's ("Air Force" before "Cloud One", tagged "US air Force"): the tag is then part of
    that other organisation's name, its project or product, not an organisation of its own."""
    before = [w.casefold() for w in WORD.findall(headline[:start])[-2:]]
    if len(before) < 2:
        return False
    for other in tags:
        words = [w.casefold() for w in WORD.findall(other)]
        if other.casefold() != tag.casefold() and len(words) >= 2 and words[-2:] == before:
            return True
    return False


def _vendor_named(entry: catalog.Organization, record: SourceRecord, cat: catalog.Catalog) -> bool:
    vendor = cat.by_key(entry.vendor) if entry.vendor else None
    if vendor is None:
        return True
    text = f"{record.headline} {record.excerpt}"
    return any(re.search(rf"(?<!\w){re.escape(a)}(?!\w)", text) for a in vendor.aliases)


CHROMIUM = re.compile(r"(?i)^(?:google )?chromium\b")


def reader_name(product: str) -> str:
    """A product as the people who use it know it (2026-12-03 audit): Chromium is the engine
    of Google Chrome, Edge and other browsers, so a Chromium flaw reads "Google Chrome and other
    Chromium-based browsers such as Edge"; a name that is exactly a catalog alias reads as the
    catalog's name ("Microsoft Outlook" is "Outlook")."""
    if CHROMIUM.match(product or ""):
        return "Google Chrome and other Chromium-based browsers such as Edge"
    entry = catalog.load().by_name(product) if product else None
    return entry.name if entry and entry.people_use else product
