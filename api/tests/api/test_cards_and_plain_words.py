"""HTTP API seam: what a feed card needs comes with every list item (the verdict and the first
general step), and exploited-flaw entries from CISA's catalog carry a plain sentence and plain
advice written by fixed rules, beside the publisher's own words (overnight audit 2026-12-02,
findings 3 and 22).

The CISA entries follow the catalog's real wording with synthetic CVE numbers.
"""

import pytest
from fastapi.testclient import TestClient

from compromised.api import create_app
from compromised.pipeline import plain_words
from tests.api.accounts import UNLIMITED, WEB_TOKEN
from tests.pipeline.test_incident_substance import record, store

CISA_ACTION = (
    "Apply mitigations in accordance with vendor instructions, ensuring compliance with CISA's"
    " BOD 26-04 guidance. Follow applicable BOD 26-04 guidance for cloud services or discontinue"
    " use of the product if mitigations are unavailable."
)


def kev(vendor, product, weakness, cve="CVE-2026-0101", excerpt=None):
    return record(
        "cisa-kev",
        f"{vendor} {product} {weakness} Vulnerability ({cve}) added to CISA's Known Exploited"
        " Vulnerabilities catalog",
        excerpt or f"{vendor} {product} contains a {weakness.lower()} vulnerability.",
        cve=cve,
        vendor=vendor,
        product=product,
        required_action=CISA_ACTION,
        exploited=True,
        date_added="2026-11-20",
        due_date="2026-12-11",
    )


def item(api, event_id, tab="all"):
    events = api.get("/v1/events", params={"tab": tab, "limit": 50}).json()["events"]
    return next(e for e in events if e["id"] == event_id)


# --- cards ------------------------------------------------------------------------------------


def test_a_list_item_carries_what_a_card_shows(api, conn):
    event_id = store(conn, kev("Microsoft", "Windows", "Privilege Escalation"))
    card = item(api, event_id)
    assert card["verdict"]["level"] == "act_now"
    assert card["verdict"]["label"] == "Act now"
    assert card["verdict"]["reason"]
    assert card["first_step"] == {"id": "update-now-first", "title": "Update Windows now"}


def test_a_workplace_flaws_card_leads_with_the_it_team(api, conn):
    event_id = store(conn, kev("Microsoft", "Windows", "Privilege Escalation"))
    other = store(conn, kev("Acme Systems", "Acme Gateway", "Path Traversal", cve="CVE-2026-0102"))
    # Not a product people use, so not on the main feed: found through search.
    found = api.get("/v1/search", params={"q": "Acme Gateway"}).json()["events"]
    [card] = [e for e in found if e["id"] == other]
    assert card["first_step"] == {"id": "tell-your-it-team", "title": "At work, tell your IT team"}
    assert card["verdict"]["level"] == "worth_checking"
    assert item(api, event_id)["first_step"]["id"] == "update-now-first"


def test_no_first_step_where_unreviewed_guidance_is_not_served(
    conn, database_url, clock, monkeypatch
):
    event_id = store(conn, kev("Microsoft", "Windows", "Privilege Escalation"))
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("WEB_ORIGINS", "https://compromised.example")
    monkeypatch.setenv("WEB_SERVER_TOKEN", WEB_TOKEN)
    monkeypatch.delenv("MAIL_PROVIDER", raising=False)
    monkeypatch.delenv("SERVE_UNREVIEWED_GUIDANCE", raising=False)
    app = create_app(database_url=database_url, clock=clock, budgets=UNLIMITED)
    with TestClient(app, headers={"x-compromised-web": WEB_TOKEN}) as production:
        card = item(production, event_id)
    assert card["first_step"] is None
    assert card["verdict"]["level"] == "act_now"


def test_research_and_claims_have_no_first_step(api, conn):
    claim = store(
        conn,
        record(
            "ransomware-live",
            "Somegroup claims Acme Clinic as a ransomware victim",
            victim="Acme Clinic",
            group="Somegroup",
            group_key="somegroup",
            attacker_claim=True,
        ),
    )
    card = item(api, claim, tab="ransomware")
    assert card["verdict"]["level"] == "not_enough_known"
    assert card["first_step"]["id"]  # a claim gets the ransomware steps, never "no source said"


# --- plain words ----------------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("weakness", "says"),
    [
        ("Time-of-check Time-of-use (TOCTOU) Race Condition", "timing"),
        ("Improper Authentication", "without signing in properly"),
        ("Remote Code Execution", "run their own code"),
        ("OS Command Injection", "run their own commands"),
        ("Path Traversal", "files"),
        ("Use-After-Free", "memory"),
        ("Some Unheard-of Weakness", None),
    ],
)
def test_a_weakness_class_reads_in_plain_words(weakness, says):
    text = plain_words.weakness(weakness)
    if says is None:
        assert text is None
    else:
        assert says in text and "vulnerability" not in text.lower()


def test_a_catalog_entry_has_a_plain_summary_and_plain_advice(api, conn):
    event_id = store(
        conn,
        kev("WordPress", "WordPress Core", "Time-of-check Time-of-use (TOCTOU) Race Condition"),
    )
    card = item(api, event_id)
    assert "Time-of-check Time-of-use (TOCTOU)" in card["headline"]  # the title stays
    assert card["summary"] is None  # the model's summary; no key here
    assert card["plain_summary"] == (
        "Attackers are already using a timing flaw in WordPress Core."
        " CISA added it to its list of exploited flaws on 20 November 2026."
    )
    assert card["action_plain"] == (
        "Install the latest WordPress Core update from WordPress, or follow its advice if there"
        " is no update yet. If neither exists, stop using it until there is."
    )
    page = api.get(f"/v1/events/{event_id}").json()
    assert page["source_advice"]["text"].startswith("Apply mitigations")  # the source's words
    assert page["source_advice"]["plain"] == card["action_plain"]


def test_an_unknown_weakness_still_gets_a_readable_sentence(api, conn):
    event_id = store(conn, kev("Microsoft", "Windows", "Some Unheard-of Weakness"))
    assert item(api, event_id)["plain_summary"] == (
        "Attackers are already using a security flaw in Windows, made by Microsoft."
        " CISA added it to its list of exploited flaws on 20 November 2026."
    )


def test_press_stories_get_no_rules_summary(api, conn):
    event_id = store(
        conn,
        record(
            "bleepingcomputer",
            "Acme Retail confirms data breach",
            "Acme Retail says hackers stole customers' names.",
        ),
    )
    card = item(api, event_id)
    assert (card["plain_summary"], card["action_plain"]) == (None, None)
