"""Patch releases and exploited-flaw batches (#21): one incident per vendor product per release
day, holding its flaws as members, instead of one incident per CVE.

Grouping key (``key_for``), decided from the real data of 2026-11-28:
- MSRC Update Guide: the product family, that is the catalog entry Microsoft's SUG ``tag`` maps
  to (every "Windows ..." component is Windows, every "Microsoft Office ..." one is Microsoft
  Office; a tag the catalog does not know is its own family), plus the release day (UTC) of
  Microsoft's ``releaseDate``, by which entries are dated. Microsoft releases on Patch Tuesday
  and on out-of-band days, so the day, not the month, separates releases.
- CISA KEV: CISA's vendor and product fields plus the day CISA added the entries
  (``dateAdded``). The catalog's raw fields are used, not the catalog entry, because KEV names
  "Multiple Products" for several vendors.
- Exploited and unexploited flaws never share a key: a flaw that attackers are already
  exploiting stays visible as an incident of its own (in Under attack, never folded into a
  release of flaws nobody is exploiting). Two flaws exploited in one product on one day share
  one. Every KEV entry is exploited.

Records from other sources never get a key. Titles and summary lines are fixed templates filled
with counts and the sources' own field values; no prose is generated.
"""

from collections import Counter
from dataclasses import dataclass
from datetime import UTC, date

from compromised.pipeline.extractor import from_structured
from compromised.records import SourceRecord

MSRC = "msrc-update-guide"
KEV = "cisa-kev"
BATCHED_SOURCES = frozenset({MSRC, KEV})
COMPONENTS_LISTED = 5
# Prefixes Microsoft's tags repeat before the component ("Microsoft Office Excel" -> "Excel").
TAG_PREFIXES = ("Microsoft Office ", "Microsoft Windows ", "Windows ", "Microsoft ")


@dataclass(frozen=True)
class Release:
    kind: str  # "patch_release" (MSRC) or "exploited_list" (CISA KEV)
    title: str
    summary: str
    flaws: int


def key_for(record: SourceRecord) -> str | None:
    """The batch this record belongs to, or None (module doc)."""
    metadata = record.metadata or {}
    day = record.published_at.astimezone(UTC).date().isoformat()
    if record.source_id == MSRC:
        family = _family(metadata)
        if not family:
            return None
        state = "exploited" if metadata.get("exploited") is True else "release"
        return f"{MSRC}|{family}|{day}|{state}"
    if record.source_id == KEV:
        vendor, product = _str(metadata.get("vendor")), _str(metadata.get("product"))
        if not (vendor or product):
            return None
        day = _str(metadata.get("date_added")) or day
        return f"{KEV}|{vendor.casefold()}|{product.casefold()}|{day}|exploited"
    return None


def describe(records: list[SourceRecord], key: str | None) -> Release | None:
    """The title and summary line of an event holding at least two members of batch ``key``;
    None otherwise (a single flaw keeps its source's own headline)."""
    if not key:
        return None
    members = [r for r in records if key_for(r) == key]
    if len(members) < 2:
        return None
    if members[0].source_id == MSRC:
        return _patch_release(members)
    return _exploited_list(members)


def _patch_release(members: list[SourceRecord]) -> Release:
    n = len(members)
    first = members[0].metadata
    affected = from_structured(first.get("product"), first.get("vendor"))
    product = affected.name if affected else _str(first.get("product"))
    day = _day(members[0].published_at.astimezone(UTC).date())
    critical = sum(1 for r in members if _str(r.metadata.get("severity")).casefold() == "critical")
    exploited = sum(1 for r in members if r.metadata.get("exploited") is True)
    if exploited == n:
        what, counted = (
            _flaws(n, "under attack"),
            f"{_count(n)} Microsoft reports attackers are exploiting",
        )
    elif critical == n:
        what, counted = _flaws(n, "critical"), f"{_count(n)} rated critical by Microsoft"
    else:
        what, counted = _flaws(n), f"{_count(n)}, {critical} rated critical by Microsoft"
    components = Counter(_component(_str(r.metadata.get("product"))) for r in members)
    listed = sorted(components.items(), key=lambda kv: (-kv[1], kv[0]))
    parts = [f"{name} {count}" for name, count in listed[:COMPONENTS_LISTED]]
    if len(listed) > COMPONENTS_LISTED:
        parts.append(f"{len(listed) - COMPONENTS_LISTED} more parts")
    summary = f"{counted}, fixed by its {day} security updates. Parts affected: {', '.join(parts)}."
    return Release(
        kind="patch_release",
        title=f"Microsoft's security updates for {product}, {day}: {what}",
        summary=summary,
        flaws=n,
    )


def _exploited_list(members: list[SourceRecord]) -> Release:
    n = len(members)
    first = members[0].metadata
    product = _kev_product(_str(first.get("vendor")), _str(first.get("product")))
    added = _str(first.get("date_added"))
    day = _day(date.fromisoformat(added)) if added else _day(members[0].published_at.date())
    ransomware = sum(
        1 for r in members if _str(r.metadata.get("known_ransomware_use")).casefold() == "known"
    )
    summary = f"CISA listed {_count(n)} in {product} as exploited by attackers on {day}."
    if ransomware:
        summary += f" {ransomware} known to be used in ransomware campaigns."
    return Release(
        kind="exploited_list",
        title=(
            f"{n} exploited flaws in {product} added to CISA's Known Exploited "
            "Vulnerabilities catalog"
        ),
        summary=summary,
        flaws=n,
    )


def _family(metadata: dict) -> str | None:
    affected = from_structured(metadata.get("product"), metadata.get("vendor"))
    if affected is None:
        return None
    return affected.key or affected.name.casefold()


def _component(tag: str) -> str:
    for prefix in TAG_PREFIXES:
        if tag.startswith(prefix) and len(tag) > len(prefix):
            return tag[len(prefix) :]
    return tag


def _kev_product(vendor: str, product: str) -> str:
    if not vendor or product == vendor or product.startswith(f"{vendor} "):
        return product or vendor
    if product.casefold() == "multiple products":
        return f"{vendor} products"
    return f"{vendor} {product}"


def _flaws(n: int, adjective: str = "") -> str:
    noun = "flaw" if n == 1 else "flaws"
    if adjective == "under attack":
        return f"{n} {noun} under attack"
    return f"{n} {adjective} {noun}" if adjective else f"{n} {noun}"


def _count(n: int) -> str:
    return f"{n} flaw" if n == 1 else f"{n} flaws"


def _day(d: date) -> str:
    return f"{d.day} {d:%B %Y}"


def _str(value) -> str:
    return value.strip() if isinstance(value, str) else ""
