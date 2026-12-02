"""What an incident's own page adds to the feed's event (docs/api-incident-substance.md): the
source's advice with where it came from, general guidance, what was involved and who is affected,
the organisation's other incidents, related incidents and the organisation's country."""

import psycopg

from compromised import catalog, incident_log, storage
from compromised.pipeline import guidance
from compromised.pipeline.impact import AUDIENCES, CUSTOMER_DATA, DATA_TYPES, Impact
from compromised.pipeline.roles import EVENT_TYPES
from compromised.records import Event

HISTORY_LIMIT = 5
RELATED_LIMIT = 5


def detail(conn: psycopg.Connection, event: Event) -> dict:
    publishers = {s.record_id: s.publisher for s in event.sources}
    history = organisation_history(conn, event)
    shown = [i["id"] for i in history["recent"]] if history else []
    return {
        "source_advice": source_advice(event),
        "guidance": guidance_out(conn, event),
        "impact": impact_out(Impact.from_json(event.impact), publishers),
        "organisation_history": history,
        "related": related(conn, event, exclude=shown),
        "organisation_country": country(event),
    }


def source_advice(event: Event) -> dict | None:
    if not event.action_line:
        return None
    source = next((s for s in event.sources if s.record_id == event.action_record_id), None)
    return {
        "text": event.action_line,
        "publisher": source.publisher if source else None,
        "record_id": source.record_id if source else None,
        "url": source.url if source else None,
    }


def guidance_out(conn: psycopg.Connection, event: Event) -> dict | None:
    if not event.is_incident or event.commentary:
        return None
    row = storage.guidance_of(conn, event.id)
    if row is None or row["playbook"] not in guidance.playbooks():
        return None
    playbook = guidance.playbooks()[row["playbook"]]
    ai = row["ai_step_ids"] is not None and row["ai_fingerprint"] == row["fingerprint"]
    if ai:
        steps = guidance.render(
            row["playbook"],
            row["ai_step_ids"],
            row["ai_organisation"] or row["organisation"],
            row["ai_product"] or row["product"],
        )
    else:
        steps = guidance.render(
            row["playbook"], row["step_ids"], row["organisation"], row["product"]
        )
    return {
        "kind": "general",
        "ai_assisted": ai,
        "reviewed": playbook.reviewed,
        "reviewer": playbook.reviewer,
        "caution": guidance.caution(ai_assisted=ai, reviewed=playbook.reviewed),
        "playbook": {"id": playbook.id, "title": playbook.title},
        "steps": steps,
        "generated_at": row["ai_at"] if ai else row["generated_at"],
        "model": row["ai_model"] if ai else None,
    }


def _evidence(value, publishers) -> dict:
    if value is None:
        return {"evidence": None, "record_id": None, "publisher": None}
    return {
        "evidence": value.evidence,
        "record_id": value.record_id,
        "publisher": publishers.get(value.record_id),
    }


def impact_out(impact: Impact, publishers: dict) -> dict:
    return {
        "data_types": [
            {
                "id": d.id,
                "label": DATA_TYPES[d.id],
                "evidence": d.evidence,
                "record_id": d.record_id,
                "publisher": publishers.get(d.record_id),
            }
            for d in impact.data_types
            if d.id in DATA_TYPES
        ],
        "audience": {
            "value": impact.audience,
            "label": AUDIENCES[impact.audience],
            **_evidence(impact.audience_evidence, publishers),
        },
        "customer_data": {
            "value": impact.customer_data,
            "label": CUSTOMER_DATA[impact.customer_data],
            **_evidence(impact.customer_data_evidence, publishers),
        },
    }


def _brief(row: dict) -> dict:
    return {
        "id": row["id"],
        "headline": row["headline"],
        "published_at": row["published_at"],
        "event_type": row["event_type"],
        "event_type_label": EVENT_TYPES.get(row["event_type"], row["event_type"]),
    }


def organisation_history(conn: psycopg.Connection, event: Event) -> dict | None:
    if not event.roles.victims:
        return None
    victim = event.roles.victims[0]
    count, rows = storage.organisation_history(
        conn, event.id, victim.key, victim.name, HISTORY_LIMIT
    )
    return {
        "organisation": {"name": victim.name, "key": victim.key},
        "count": count,
        "recent": [_brief(r) for r in rows],
    }


def related(conn: psycopg.Connection, event: Event, *, exclude: list[int]) -> list[dict]:
    products = event.roles.products
    if not (products or event.cves or event.threat_actors):
        return []
    rows = storage.related_events(
        conn,
        event.id,
        product_keys=[p.key for p in products if p.key],
        product_names=[p.name for p in products],
        cves=list(event.cves),
        actors=list(event.threat_actors),
        exclude=exclude,
        limit=RELATED_LIMIT,
    )
    return [
        {**_brief(r), "shared": {"kind": r["shared_kind"], "value": r["shared_value"]}}
        for r in rows
    ]


def country(event: Event) -> dict | None:
    """Where the victim (else the organisation the incident is filed under) is based, from the
    catalog only."""
    keys = [v.key for v in event.roles.victims if v.key] or [event.organization_key]
    for key in keys:
        entry = catalog.load().by_key(key) if key else None
        if entry and entry.country in incident_log.countries():
            found = incident_log.countries()[entry.country]
            return {"code": found.code, "name": found.name}
    return None
