"""Which incidents involve a service: the one rule shared by the lookup (#12) and the curated
feed of My services (#24).

A service is either a catalog entry (by key) or a name the catalog does not know. An incident
involves a catalog entry when its organization is that entry or, for a vendor, one of the
vendor's products ("Microsoft" includes Windows and Office), or when its organization's name is
the entry's name (case aside). It involves an unknown name when its organization's name is that
name (case aside).

Since 2026-12-02 (docs/api-incident-substance.md) an incident also involves a service through
its evidenced roles (#22): a victim, or the product or vendor of a flaw, with the entry's key or
name. Only
``condition`` changed; ``reasons`` says which role matched, for "Because you use ...".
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


# Product and vendor roles say who an incident involves only when it is about a flaw in that
# software; in a breach they are often just the route in ("through an employee's GitHub account"),
# which must not put the breach in a Microsoft user's feed.
FLAW_TYPES = ("vulnerability", "exploitation", "patch_release", "supply_chain")


def condition(interest: Interest, events: str = "events") -> tuple[str, list]:
    """SQL condition (and its parameters) true for an incident in ``events`` that involves
    ``interest``: through the organisation it is filed under when that is a strong match (never
    only the platform something runs on, 2026-12-02 audit) or, since #22's roles, through an
    evidenced victim, or the product or vendor of a flaw (``FLAW_TYPES``). A reporter never
    matches. Commentary is never an incident."""
    keys, names = list(interest.keys), list(interest.names)
    sql = (
        f"(not {events}.commentary and ({events}.organization_confidence is distinct from 'weak'"
        f" and ({events}.organization_key = any(%s)"
        f" or lower({events}.organization) in (select lower(n) from unnest(%s::text[]) n))"
        f" or exists (select 1 from event_roles mr where mr.event_id = {events}.id"
        "   and (mr.role = 'victim' or (mr.role in ('product', 'vendor')"
        f"     and {events}.event_type in ({', '.join(repr(t) for t in FLAW_TYPES)})))"
        "   and (mr.organization_key = any(%s)"
        "     or lower(mr.name) in (select lower(n) from unnest(%s::text[]) n)))))"
    )
    return sql, [keys, names, keys, names]


def reasons(event, services) -> list[dict]:
    """Why an incident is in a reader's feed: for each of ``services`` (each with ``id``,
    ``key``, ``name`` and ``interest``) that it involves, the first role that matched, in the
    order victim, product, vendor, else ``organisation`` (filed under it, no role says more)."""
    out = []
    for service in services:
        interest = service.interest
        keys = set(interest.keys)
        names = {n.casefold() for n in interest.names}

        def hit(key, name, keys=keys, names=names):
            return (key is not None and key in keys) or (name or "").casefold() in names

        flaw = event.event_type in FLAW_TYPES
        groups = [("victim", event.roles.victims)]
        if flaw:
            groups += [("product", event.roles.products), ("vendor", event.roles.vendors)]
        role = next(
            (label for label, group in groups if any(hit(r.key, r.name) for r in group)), None
        )
        if role is None and hit(event.organization_key, event.affected_organization):
            role = "organisation"
        if role is not None:
            out.append(
                {
                    "service_id": getattr(service, "id", None),
                    "name": service.name,
                    "key": service.key,
                    "role": role,
                }
            )
    return out
