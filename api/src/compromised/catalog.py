"""The curated alias dictionary (data/catalog.json): vendors, products and services.

Each organization entry carries its aliases, its vendor, whether it is a product people use
(the flag that gates vulnerabilities into the feed), a logo key for the web app and the country
it is headquartered in (#18; empty when not known with confidence). The file
also lists threat actors, reporters and agencies, and every country by its common names; none of
them is ever the affected organization. A national body with a name of its own ("FinCEN", "US
Treasury") is not a bare country name and stays an organization.
"""

import json
import re
from dataclasses import dataclass
from functools import cache
from importlib import resources


@dataclass(frozen=True)
class Organization:
    key: str
    name: str
    aliases: tuple[str, ...]
    vendor: str | None
    people_use: bool
    logo: str
    # ISO 3166-1 alpha-2 code of where the organisation is headquartered (a product: its
    # vendor's); "" when not known with confidence. Used only to place it on the globe (#18).
    country: str = ""
    # The web address whose logo readers know for it (#20), a bare hostname; "" when not known
    # with confidence. A product with its own site and mark has its own (windows.com); one
    # without either, its vendor's. The web app asks the logo service for it.
    domain: str = ""
    # Listed among everyday apps in the service picker; False for what people use only inside
    # something else (WebKit runs inside Safari and every iPhone browser), whose flaws still count.
    everyday: bool = True


@dataclass(frozen=True)
class ThreatActor:
    name: str
    state_linked: bool


@dataclass(frozen=True)
class Catalog:
    organizations: tuple[Organization, ...]
    threat_actors: tuple[ThreatActor, ...]
    not_organizations: frozenset[str]
    countries: frozenset[str]
    # States, provinces and regions (#21): a name that is only one of them is a weak match.
    regions: frozenset[str] = frozenset()
    # Product aliases that are ordinary words or other names; they need their vendor named (#21).
    ambiguous_aliases: frozenset[str] = frozenset()
    # Logo addresses for notable organisations known only from incidents, checked by hand
    # (logos coverage, 2026-12-04): by name, so a headline never matches them as an entry would.
    domains_by_name: tuple[tuple[str, str], ...] = ()
    # The service picker's first screen, by key (the lead, 2026-12-04): everyday services across
    # kinds, one per maker, so a reader sees their bank, shop and phone company, not one maker's
    # products thirty times.
    picker_first: tuple[str, ...] = ()

    def by_key(self, key: str) -> Organization | None:
        return _index(self).get(key)

    def picker_order(self) -> list[Organization]:
        """Every organisation once, in the service picker's order: the curated first screen, then
        the other everyday brands, then makers' other products (Word after Microsoft has been
        shown), then the rest of the catalog, each part in catalog order."""
        first = [o for k in self.picker_first if (o := self.by_key(k))]
        seen = {o.key for o in first}
        rest = [o for o in self.organizations if o.key not in seen]

        def part(o: Organization) -> int:
            if not (o.people_use and o.everyday):
                return 2
            return 1 if o.vendor else 0

        return first + sorted(rest, key=part)

    def domain_by_name(self, name: str) -> str | None:
        """The hand-checked logo address of an organisation known only from its incidents."""
        wanted = name.strip().casefold()
        return next((d for n, d in self.domains_by_name if n.casefold() == wanted), None)

    def domain_for(self, key: str | None) -> str | None:
        """The web address whose logo readers know for ``key`` (#20); None when the key is not
        in the catalog or its address is not known with confidence."""
        entry = self.by_key(key) if key else None
        return (entry.domain or None) if entry else None

    def by_name(self, name: str) -> Organization | None:
        """The entry one of whose aliases is exactly ``name`` (case-insensitive), if any."""
        return _alias_index(self).get(name.strip().casefold())

    def resolve(self, name: str) -> Organization | None:
        """The entry a reader's typed ``name`` means (the lookup, #12): an alias, the display
        name or the key, ignoring case, spacing, surrounding punctuation and a company suffix
        ("Inc.", "Ltd", ".com"). None when the catalog does not know it."""
        tidy = " ".join(name.split()).strip(" .,;:!?'\"").casefold()
        if not tidy:
            return None
        candidates = [tidy, _SUFFIX.sub("", tidy).strip(" .,")]
        for candidate in candidates:
            found = (
                _alias_index(self).get(candidate)
                or _display_index(self).get(candidate)
                or _index(self).get(candidate)
            )
            if found:
                return found
        return None

    def products_of(self, key: str) -> tuple[Organization, ...]:
        """Entries whose vendor is ``key`` (Windows and Office for Microsoft)."""
        return tuple(o for o in self.organizations if o.vendor == key)

    def first_in(self, text: str) -> Organization | None:
        """The organization named earliest in ``text`` (longest alias wins at one position).

        A match that opens the text and is followed by a colon ("Microsoft: China's hackers...")
        is the speaker, not the subject, and is skipped.
        """
        for match in _alias_pattern(self).finditer(text):
            if match.start() == 0 and text[match.end() :].startswith(":"):
                continue
            return _alias_index(self)[match.group(0).casefold()]
        return None

    def matches_in(self, text: str):
        """Every catalog name in ``text``, earliest first, as (organization, start, end); the
        longest alias wins at one position. Like ``first_in``, an opening match followed by a
        colon is the speaker and is skipped."""
        for match in _alias_pattern(self).finditer(text):
            if match.start() == 0 and text[match.end() :].startswith(":"):
                continue
            yield _alias_index(self)[match.group(0).casefold()], match.start(), match.end()

    def is_region(self, name: str) -> bool:
        return name.strip().casefold() in _regions(self)

    def is_ambiguous(self, alias: str) -> bool:
        return alias.casefold() in {a.casefold() for a in self.ambiguous_aliases}

    def actors_in(self, text: str) -> list[ThreatActor]:
        return [a for a in self.threat_actors if _whole_word(a.name).search(text)]

    def is_not_organization(self, name: str) -> bool:
        """True for reporters, agencies, bare country names and threat actors."""
        return name.strip().casefold() in _excluded_names(self)


@cache
def load() -> Catalog:
    raw = json.loads(
        resources.files("compromised").joinpath("data", "catalog.json").read_text("utf-8")
    )
    return Catalog(
        organizations=tuple(
            Organization(
                key=o["key"],
                name=o["name"],
                aliases=tuple(o["aliases"]),
                vendor=o["vendor"],
                people_use=o["people_use"],
                logo=o["logo"],
                country=o.get("country", ""),
                domain=o.get("domain", ""),
                everyday=o.get("everyday", True),
            )
            for o in raw["organizations"]
        ),
        threat_actors=tuple(
            ThreatActor(name=a["name"], state_linked=a["state_linked"])
            for a in raw["threat_actors"]
        ),
        not_organizations=frozenset(raw["not_organizations"]),
        countries=frozenset(raw["countries"]),
        regions=frozenset(raw.get("regions", [])),
        ambiguous_aliases=frozenset(raw.get("ambiguous_aliases", [])),
        domains_by_name=tuple(raw.get("domains_by_name", {}).items()),
        picker_first=tuple(raw.get("picker_first", [])),
    )


def _whole_word(alias: str) -> re.Pattern[str]:
    return re.compile(rf"(?<!\w){re.escape(alias)}(?!\w)")


@cache
def _index(catalog: Catalog) -> dict[str, Organization]:
    return {o.key: o for o in catalog.organizations}


@cache
def _alias_index(catalog: Catalog) -> dict[str, Organization]:
    return {alias.casefold(): o for o in catalog.organizations for alias in o.aliases}


@cache
def _display_index(catalog: Catalog) -> dict[str, Organization]:
    return {o.name.casefold(): o for o in catalog.organizations}


_SUFFIX = re.compile(
    r"(?:,?\s+(?:inc|incorporated|corp|corporation|co|company|ltd|limited|llc|plc|gmbh|ag|sa)\.?"
    r"|\.(?:com|net|org|io|co\.uk))$"
)


@cache
def _excluded_names(catalog: Catalog) -> frozenset[str]:
    return frozenset(
        [n.casefold() for n in catalog.not_organizations]
        + [c.casefold() for c in catalog.countries]
        + [a.name.casefold() for a in catalog.threat_actors]
    )


@cache
def _regions(catalog: Catalog) -> frozenset[str]:
    return frozenset(r.casefold() for r in catalog.regions)


@cache
def _alias_pattern(catalog: Catalog) -> re.Pattern[str]:
    aliases = sorted(
        {a for o in catalog.organizations for a in o.aliases}, key=lambda a: (-len(a), a)
    )
    return re.compile(r"(?<!\w)(?:" + "|".join(re.escape(a) for a in aliases) + r")(?!\w)")
