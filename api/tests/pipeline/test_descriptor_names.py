"""Pipeline seam: a describing phrase before a name ("French bank BRED") is not the name.

Real headline seen on Home on 2026-12-03 (mvp@e345678): "Cyberattack on French bank BRED exposes
customer data, disrupts transactions" was filed under "French bank", and its first step read
"Check whether French bank says you are affected". The name is the one after the description;
when the description is all the record gives, no organisation is named.
"""

import pytest

from compromised import storage
from compromised.pipeline import guidance, roles
from tests.pipeline.test_incident_substance import record, store

BRED = "Cyberattack on French bank BRED exposes customer data, disrupts transactions"


def steps_of(conn, event_id):
    g = storage.guidance_of(conn, event_id)
    return (
        guidance.render(g["playbook"], g["step_ids"], g["organisation"], g["product"]) if g else []
    )


def text(steps):
    return " ".join(f"{s['title']} {s['detail']}" for s in steps)


def test_bred_is_named_not_the_phrase_describing_it(conn):
    event_id = store(conn, record("securityaffairs", BRED, ""))
    e = storage.get_event(conn, event_id)
    assert e.affected_organization == "BRED"
    assert "French bank" not in text(steps_of(conn, event_id))
    assert "BRED" in text(steps_of(conn, event_id))


@pytest.mark.parametrize(
    ("headline", "name"),
    [
        (BRED, "BRED"),
        ("French bank BRED confirms data breach", "BRED"),
        ("Ransomware attack hits Spanish airline Volotea", "Volotea"),
        ("Hackers breach UK retailer Marks and Spencer", "Marks and Spencer"),
        ("Cyberattack on Japanese carmaker Nissan disrupts production", "Nissan"),
        ("Hackers hit US health insurer Aflac", "Aflac"),
        ("Software giant SAP confirms cyber incident", "SAP"),
    ],
)
def test_the_name_after_a_description_is_the_victim(headline, name):
    r = record("securityaffairs", headline, "")
    assert [v.name for v in roles.victim_evidence(r)] == [name]


@pytest.mark.parametrize(
    "headline",
    [
        "Cyberattack on French bank exposes customer data",
        "Cyberattack on Spanish airline exposes data",
    ],
)
def test_a_description_alone_is_no_victim(headline):
    assert roles.victim_evidence(record("securityaffairs", headline, "")) == []


def test_a_description_alone_names_no_organisation_in_the_steps(conn):
    event_id = store(
        conn, record("securityaffairs", "Cyberattack on French bank exposes customer data", "")
    )
    e = storage.get_event(conn, event_id)
    assert e.affected_organization in (None, "", "unknown")  # the stored "no organisation"
    assert "French bank" not in text(steps_of(conn, event_id))


def test_a_national_body_named_by_its_country_is_still_kept():
    # One government per country: "British government" names the body (2026-11 behaviour).
    r = record(
        "bleepingcomputer",
        "British government takes services offline following 'cyber incident'",
        "",
    )
    assert [v.name for v in roles.victim_evidence(r)] == ["British government"]
