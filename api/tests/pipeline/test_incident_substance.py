"""Pipeline seam: what an incident involved, who it affects, and the general guidance chosen for
it (docs/api-incident-substance.md), with no model and no key.

Every headline and excerpt here is synthetic and says so in its URL (example.com); none
describes a real incident. They imitate the wording publishers use.
"""

from datetime import UTC, datetime, timedelta
from itertools import count

from compromised import sources, storage
from compromised.pipeline import deduplicator, guidance, scope
from compromised.pipeline.impact import AUDIENCES, CUSTOMER_DATA, DATA_TYPES, Impact
from compromised.records import SourceRecord

AT = datetime(2026, 11, 30, 9, 0, tzinfo=UTC)
_ids = count(1)


def record(source_id: str, headline: str, excerpt: str = "", *, hours=0, **metadata):
    n = next(_ids)
    url = f"https://example.com/synthetic/{n}"
    return SourceRecord(
        source_id=source_id,
        guid=url,
        canonical_url=url,
        original_url=url,
        headline=headline,
        excerpt=excerpt,
        published_at=AT + timedelta(hours=hours),
        fetched_at=AT + timedelta(hours=hours),
        metadata=metadata,
    )


def store(conn, *records) -> int:
    """Store records as the worker would and return the last one's event id."""
    for source in sources.REGISTRY:
        storage.upsert_source(conn, source)
    event_id = None
    for r in records:
        event_id = deduplicator.assign(conn, r).event_id
        scope.refresh_event(conn, event_id)
    return event_id


def impact_of(conn, event_id) -> Impact:
    return Impact.from_json(storage.get_event(conn, event_id).impact)


def guidance_row(conn, event_id):
    return storage.guidance_of(conn, event_id)


# --- impact ------------------------------------------------------------------------------------


def test_a_breach_names_the_data_taken_and_who_it_belongs_to_with_the_words_that_say_so(conn):
    event_id = store(
        conn,
        record(
            "bleepingcomputer",
            "Acme Retail confirms data breach after hackers stole customer records",
            "Acme Retail says hackers stole customers' names, email addresses and phone numbers"
            " from its online store.",
        ),
    )
    found = impact_of(conn, event_id)
    assert [d.id for d in found.data_types] == ["email_addresses", "names", "phone_numbers"]
    first = found.data_types[0]
    assert "email addresses" in first.evidence
    assert first.record_id == storage.get_event(conn, event_id).sources[0].record_id
    assert found.audience == "customers"
    assert "customer" in found.audience_evidence.evidence
    assert found.customer_data == "yes"


def test_data_a_source_says_was_safe_is_not_listed(conn):
    event_id = store(
        conn,
        record(
            "securityaffairs",
            "Acme Vault hacked: customer names and emails copied",
            "An attacker copied customer names and emails. Customer vaults and passwords"
            " remained safe, the company said.",
        ),
    )
    kinds = impact_of(conn, event_id).kinds()
    assert "passwords" not in kinds
    assert {"names", "email_addresses"} <= kinds


def test_what_a_flaw_could_expose_is_not_what_was_taken(conn):
    event_id = store(
        conn,
        record(
            "thehackernews",
            "Acme Billing breach: SQL injection could expose customer data and password hashes",
            "A flaw in Acme Billing could allow anyone to retrieve customer records.",
        ),
    )
    assert impact_of(conn, event_id).data_types == ()


def test_no_customer_data_is_stated_as_no_with_its_evidence(conn):
    event_id = store(
        conn,
        record(
            "securityweek",
            "Acme Soft confirms cyberattack, source code stolen",
            "Hackers copied source code from Acme Soft's code repository. No customer data was"
            " accessed, the company said.",
        ),
    )
    found = impact_of(conn, event_id)
    assert found.kinds() == {"source_code"}
    assert (found.customer_data, found.audience) == ("no", "company_only")
    assert "No customer data was accessed" in found.customer_data_evidence.evidence


def test_when_the_sources_do_not_say_nothing_is_guessed(conn):
    event_id = store(
        conn,
        record(
            "therecord",
            "Acme Logistics confirms cyberattack",
            "Acme Logistics said it detected suspicious activity in its IT environment.",
        ),
    )
    found = impact_of(conn, event_id)
    assert found.data_types == ()
    assert (found.audience, found.audience_evidence) == ("unknown", None)
    assert (found.customer_data, found.customer_data_evidence) == ("not_stated", None)


def test_an_attackers_claim_never_supplies_impact(conn):
    event_id = store(
        conn,
        record(
            "ransomware-live",
            "Somegroup claims attack on Acme Clinic",
            "Stolen: patient records, passwords and credit cards.",
            victim="Acme Clinic",
            group="Somegroup",
            attacker_claim=True,
        ),
    )
    assert impact_of(conn, event_id).data_types == ()


def test_research_and_announcements_have_no_impact_and_no_guidance(conn):
    event_id = store(
        conn,
        record(
            "thehackernews",
            "Acme Labs unveils new password manager with passkey support",
            "Acme Labs announced a new product that stores passwords and email addresses.",
        ),
    )
    event = storage.get_event(conn, event_id)
    assert event.is_incident is False
    assert impact_of(conn, event_id) == Impact()
    assert guidance_row(conn, event_id) is None


def test_the_vocabularies_have_plain_labels():
    assert all(label and label[0].isupper() for label in DATA_TYPES.values())
    assert set(AUDIENCES) == {
        "customers",
        "individuals",
        "employees",
        "product_users",
        "company_only",
        "unknown",
    }
    assert set(CUSTOMER_DATA) == {"yes", "no", "not_stated"}


# --- guidance: selection --------------------------------------------------------------------------


def test_exposed_personal_data_gets_the_personal_data_steps_that_apply(conn):
    event_id = store(
        conn,
        record(
            "bleepingcomputer",
            "Acme Retail confirms data breach after hackers stole customer records",
            "Acme Retail says hackers stole customers' names, email addresses and phone numbers.",
        ),
    )
    row = guidance_row(conn, event_id)
    assert row["playbook"] == "personal-data"
    assert "beware-phone-scams" in row["step_ids"]  # phone numbers were taken
    assert "freeze-credit" not in row["step_ids"]  # no ID number was
    assert row["organisation"] == "Acme Retail"


def test_stolen_passwords_get_the_credentials_playbook(conn):
    event_id = store(
        conn,
        record(
            "bleepingcomputer",
            "Acme Forum breached, hackers stole user passwords",
            "Hackers breached Acme Forum and stole usernames and hashed passwords.",
        ),
    )
    row = guidance_row(conn, event_id)
    assert row["playbook"] == "credentials"
    assert row["step_ids"][0] == "change-password"


def test_an_attack_with_nothing_said_about_data_gets_general_company_steps_naming_it(conn):
    event_id = store(
        conn,
        record(
            "therecord",
            "Acme Logistics confirms cyberattack",
            "Acme Logistics said it detected suspicious activity in its IT environment.",
        ),
    )
    row = guidance_row(conn, event_id)
    assert row["playbook"] == "company-attacked"
    steps = guidance.render(row["playbook"], row["step_ids"], row["organisation"], row["product"])
    assert steps[0]["title"] == "Watch for what Acme Logistics says"
    assert all(s["source_url"].startswith("https://") for s in steps)


def test_source_code_with_no_customer_data_says_nothing_is_needed_now(conn):
    event_id = store(
        conn,
        record(
            "securityweek",
            "Acme Soft confirms cyberattack, source code stolen",
            "Hackers copied source code. No customer data was accessed, the company said.",
        ),
    )
    row = guidance_row(conn, event_id)
    assert row["playbook"] == "internal-only"
    assert row["step_ids"][0] == "nothing-needed-now"
    assert "watch-for-official-notice" not in row["step_ids"]


def test_an_exploited_flaw_gets_update_steps_for_its_product_and_keeps_the_source_advice(conn):
    event_id = store(
        conn,
        record(
            "cisa-kev",
            "Microsoft Windows Privilege Escalation Vulnerability (CVE-2026-0001) added to CISA's"
            " Known Exploited Vulnerabilities catalog",
            "Microsoft Windows contains a privilege escalation vulnerability.",
            cve="CVE-2026-0001",
            vendor="Microsoft",
            product="Windows",
            required_action="Apply mitigations per vendor instructions or discontinue use.",
            exploited=True,
        ),
    )
    event = storage.get_event(conn, event_id)
    assert event.action_record_id == event.sources[0].record_id
    row = guidance_row(conn, event_id)
    assert row["playbook"] == "software-update"
    assert row["step_ids"][0] == "update-now-first"  # one update step, with its urgency
    steps = guidance.render(row["playbook"], row["step_ids"], row["organisation"], row["product"])
    assert steps[0]["title"] == "Update Windows now"


def test_a_ransomware_claim_gets_ransomware_steps_without_post_attack_disruption(conn):
    event_id = store(
        conn,
        record(
            "ransomware-live",
            "Somegroup claims attack on Acme Clinic",
            victim="Acme Clinic",
            group="Somegroup",
            attacker_claim=True,
        ),
    )
    row = guidance_row(conn, event_id)
    assert row["playbook"] == "ransomware"
    assert "avoid-leak-sites" in row["step_ids"]
    # Only the attacker says so: nothing that presumes the attack happened.
    assert "expect-disruption" not in row["step_ids"]


def test_guidance_is_regenerated_only_when_the_evidence_changes_materially(conn):
    first = record(
        "therecord",
        "Acme Logistics confirms cyberattack",
        "Acme Logistics said it detected suspicious activity in its IT environment.",
    )
    event_id = store(conn, first)
    before = guidance_row(conn, event_id)
    conn.execute(
        "update event_guidance set generated_at = %s, ai_fingerprint = fingerprint,"
        " ai_step_ids = step_ids where event_id = %s",
        (AT, event_id),
    )

    scope.refresh_event(conn, event_id)  # nothing new
    same = guidance_row(conn, event_id)
    assert (same["generated_at"], same["ai_fingerprint"]) == (AT, before["fingerprint"])

    # A second report joins the incident and says passwords were taken.
    storage.insert_record(
        conn,
        record(
            "bleepingcomputer",
            "Acme Logistics data breach exposes customer passwords",
            "Acme Logistics said hackers stole customers' passwords during the cyberattack.",
            hours=2,
        ),
        event_id,
    )
    scope.refresh_event(conn, event_id)
    changed = guidance_row(conn, event_id)
    assert changed["playbook"] == "credentials"
    assert changed["generated_at"] != AT
    assert changed["ai_fingerprint"] != changed["fingerprint"]  # the model must tailor again


# --- the playbooks themselves ---------------------------------------------------------------------

PLAYBOOK_IDS = {
    "credentials",
    "personal-data",
    "payment-cards",
    "software-update",
    "workplace-software",
    "tampered-software",
    "flaw-not-named",
    "hosted-service",
    "blocked-release",
    "ransomware",
    "phishing-scam",
    "internal-only",
    "service-outage",
    "company-attacked",
}


def test_every_playbook_is_a_reviewable_draft_with_sourced_plain_steps():
    books = guidance.playbooks()
    assert set(books) == PLAYBOOK_IDS
    probe = guidance.Situation(event_type="breach", is_incident=True, impact=Impact())
    for book in books.values():
        assert book.reviewed is False and book.reviewer is None, book.id
        assert len({s.id for s in book.steps}) == len(book.steps)
        unconditional = [s for s in book.steps if not s.when]
        assert len(unconditional) >= guidance.MIN_STEPS, book.id
        for step in book.steps:
            assert step.source_url.startswith("https://"), step.id
            assert step.title and step.detail and step.why and step.effort and step.source_name
            assert len(step.title) <= 70, step.id
            for condition in step.when + step.unless:
                probe.holds(condition)  # raises for an unknown condition
            # Never tell a reader they are compromised or exposed.
            text = f"{step.title} {step.detail} {step.why}".casefold()
            assert "you are compromised" not in text and "you were exposed" not in text


def test_the_caution_says_what_the_advice_is_and_that_drafts_are_unreviewed():
    assert guidance.caution(ai_assisted=True, reviewed=False).startswith("AI-assisted general")
    assert "grain of salt" in guidance.caution(ai_assisted=True, reviewed=True)
    rules = guidance.caution(ai_assisted=False, reviewed=False)
    assert rules.startswith("General advice") and guidance.CAUTION_DRAFT in rules
    assert guidance.CAUTION_DRAFT not in guidance.caution(ai_assisted=False, reviewed=True)


def test_a_password_managers_name_is_not_a_password_taken(conn):
    event_id = store(
        conn,
        record(
            "thehackernews",
            "Acme Pass breached, customer email addresses stolen",
            "Password management software Acme Pass disclosed that customer email addresses were"
            " stolen; password vaults were not accessed.",
        ),
    )
    found = impact_of(conn, event_id)
    assert "passwords" not in found.kinds()
    assert "email_addresses" in found.kinds()
