"""Which incidents involve which of a list of services or tools, in one query.

Uses ``matching.condition`` (the lookup's and the curated feed's rule), so when incidents match
through roles as well, alerts, digests and team delivery follow without change here. Only
incidents count: never commentary, research, announcements or other non-incidents.
"""

from collections import defaultdict

import psycopg

from compromised import matching

CHUNK = 50  # services per query


def involved(
    conn: psycopg.Connection,
    labelled: list[tuple[str, matching.Interest]],
    where: str = "true",
    params: tuple | list = (),
) -> dict[int, list[str]]:
    """For each incident (in ``events e`` meeting ``where``) involving any interest, the labels
    of the interests it involves, in the order given."""
    out: dict[int, list[str]] = defaultdict(list)
    usable = [(label, interest) for label, interest in labelled if interest]
    order = {label: i for i, (label, _) in enumerate(usable)}
    for start in range(0, len(usable), CHUNK):
        parts, values = [], []
        for label, interest in usable[start : start + CHUNK]:
            condition, condition_params = matching.condition(interest, "e")
            parts.append(
                f"select %s::text, e.id from events e"
                f" where {condition} and e.is_incident and ({where})"
            )
            values += [label, *condition_params, *params]
        for label, event_id in conn.execute(" union all ".join(parts), values):
            if label not in out[event_id]:
                out[event_id].append(label)
    for labels in out.values():
        labels.sort(key=order.__getitem__)
    return dict(out)


def only_from(sources: frozenset[str]) -> tuple[str, list]:
    """SQL (on ``e``) true when the incident is reported by a source outside ``sources``: the
    condition for team delivery when some sources may not be used for it."""
    if not sources:
        return "true", []
    return (
        (
            "exists (select 1 from source_records r where r.event_id = e.id"
            " and not (r.source_id = any(%s)))"
        ),
        [sorted(sources)],
    )
