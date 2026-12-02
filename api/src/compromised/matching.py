"""Which incidents involve a service: the one rule shared by the lookup (#12) and the curated
feed of My services (#24).

A service is either a catalog entry (by key) or a name the catalog does not know. An incident
involves a catalog entry when its organization is that entry or, for a vendor, one of the
vendor's products ("Microsoft" includes Windows and Office), or when its organization's name is
the entry's name (case aside). It involves an unknown name when its organization's name is that
name (case aside).

The seam for issue #22: today an incident has one organization (``events.organization_key`` and
``events.organization``). When #22 gives incidents victim and product roles, only ``condition``
changes (to match a service against either role); ``interest_in`` and every caller stay as they
are.
"""

from dataclasses import dataclass

from compromised import catalog


@dataclass(frozen=True)
class Interest:
    """What one or more services stand for in stored incidents."""

    keys: tuple[str, ...] = ()  # catalog keys
    names: tuple[str, ...] = ()  # organization names, compared ignoring case

    def __bool__(self) -> bool:
        return bool(self.keys or self.names)

    def __or__(self, other: "Interest") -> "Interest":
        return Interest(
            keys=tuple(dict.fromkeys(self.keys + other.keys)),
            names=tuple(dict.fromkeys(self.names + other.names)),
        )


def interest_in(*, key: str | None = None, name: str | None = None) -> Interest:
    """The interest of one catalog entry (``key``) or one name the catalog does not know."""
    if key is not None:
        known = catalog.load()
        entry = known.by_key(key)
        if entry is None:
            return Interest()
        return Interest(
            keys=(entry.key, *(p.key for p in known.products_of(entry.key))),
            names=(entry.name,),
        )
    return Interest(names=(name,)) if name else Interest()


def condition(interest: Interest, events: str = "events") -> tuple[str, list]:
    """SQL condition (and its parameters) true for an incident in ``events`` that involves
    ``interest``. Commentary is never an incident."""
    sql = (
        f"(not {events}.commentary and ({events}.organization_key = any(%s)"
        f" or lower({events}.organization) in (select lower(n) from unnest(%s::text[]) n)))"
    )
    return sql, [list(interest.keys), list(interest.names)]
