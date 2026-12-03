"""Pipeline seam: "Act now" only for what an ordinary person must do something about now
(docs/api-incident-substance.md, section 9), and steps that name the right product.

Act now needs either a source saying customers' passwords, login details, cards or bank details
were taken (the floor, unchanged), or a flaw that attackers are confirmed to be using in a product
on the catalog's "people use" list (compromised.catalog). Every other exploited flaw is Worth
checking, said to be for whoever runs that software. Suspected exploitation is not confirmed.

Headlines from CISA's catalog follow its real wording with synthetic CVE numbers; press headlines
are synthetic or, where named, follow the real headline the fix was made for.
"""

from compromised import config, storage, verdicts
from compromised.pipeline import guidance, verdict
from tests.pipeline.test_incident_substance import record, store
from tests.pipeline.test_verdict import FakeAssessor, assessor


def kev(vendor, product, name, cve="CVE-2026-0001", **extra):
    return record(
        "cisa-kev",
        f"{vendor} {product} {name} Vulnerability ({cve}) added to CISA's Known Exploited"
        " Vulnerabilities catalog",
        f"{vendor} {product} contains a {name.lower()} vulnerability.",
        cve=cve,
        vendor=vendor,
        product=product,
        required_action="Apply mitigations per vendor instructions.",
        exploited=True,
        **extra,
    )


def level_of(conn, event_id):
    row = storage.verdict_of(conn, event_id)
    return row["level"], row["floor"]


def steps_of(conn, event_id):
    row = storage.guidance_of(conn, event_id)
    return row["playbook"], guidance.render(
        row["playbook"], row["step_ids"], row["organisation"], row["product"]
    )


# --- exploited flaws ---------------------------------------------------------------------------


def test_an_exploited_flaw_in_software_businesses_run_is_worth_checking_for_it_teams(conn):
    event_id = store(conn, kev("UnrealIRCd", "UnrealIRCd", "Improper Neutralization of Delimiters"))
    assert level_of(conn, event_id) == ("worth_checking", "worth_checking")
    reason = storage.verdict_of(conn, event_id)["reason"]
    assert reason == verdict.REASONS["exploited_workplace"]
    assert "IT teams" in reason and not verdict.SECOND_PERSON.search(reason)


def test_the_model_cannot_raise_a_workplace_flaw_to_act_now(conn):
    event_id = store(
        conn, kev("Cisco", "BroadWorks", "Improper Restriction of XML External Entity")
    )
    model = FakeAssessor({"level": "act_now", "reason": "Attackers are using it."})
    outcome = assessor(model).assess(conn, event_id)
    assert model.sent and "act_now" not in model.sent[0].allowed
    assert outcome.reason == "rejected"
    assert level_of(conn, event_id) == ("worth_checking", "worth_checking")


def test_an_exploited_flaw_in_a_product_people_use_is_act_now(conn):
    event_id = store(conn, kev("Microsoft", "Windows", "Privilege Escalation"))
    assert level_of(conn, event_id) == ("act_now", "worth_checking")
    assert storage.verdict_of(conn, event_id)["reason"] == verdict.REASONS["exploited"]


def test_multiple_products_of_a_maker_people_use_is_act_now(conn):
    event_id = store(conn, kev("Apple", "Multiple Products", "Improper Authentication"))
    assert level_of(conn, event_id)[0] == "act_now"


def test_a_catalog_product_named_with_its_makers_prefix_is_recognised(conn):
    event_id = store(
        conn, kev("Microsoft", "Office Outlook", "Missing User Interaction", cve="CVE-2026-0002")
    )
    assert level_of(conn, event_id)[0] == "act_now"


def test_suspected_exploitation_is_not_confirmed(conn):
    event_id = store(
        conn,
        record(
            "thehackernews",
            "WhatsApp Patches 3 Security Flaws, Including Android Bug Suspected of Use in Scams",
            "Meta-owned WhatsApp has addressed security vulnerabilities, including one impacting"
            " its Android app that it suspects may have been exploited in connection with scam"
            " messages.",
        ),
    )
    assert level_of(conn, event_id) == ("worth_checking", None)
    assert storage.verdict_of(conn, event_id)["reason"] == verdict.REASONS["suspected"]


def test_a_press_report_of_confirmed_exploitation_in_a_product_people_use_is_act_now(conn):
    event_id = store(
        conn,
        record(
            "bleepingcomputer",
            "Hackers exploit Chrome zero-day flaw in attacks",
            "Google says it is aware that an exploit for the flaw exists in the wild.",
        ),
    )
    assert level_of(conn, event_id)[0] == "act_now"


def test_a_zero_day_alone_is_not_confirmed_exploitation(conn):
    event_id = store(
        conn,
        record(
            "bleepingcomputer",
            "Unpatched Firefox zero-day flaw lets websites take over the browser",
            "Mozilla is preparing a fix for the flaw.",
        ),
    )
    assert level_of(conn, event_id) == ("worth_checking", None)


def test_a_flaw_described_by_its_weakness_is_not_data_taken(conn):
    # "Use of Hard-coded Credentials" names the kind of flaw, not login details stolen.
    event_id = store(conn, kev("Cisco", "Expressway Series", "Use of Hard-coded Credentials"))
    assert storage.get_event(conn, event_id).impact["data_types"] == []
    assert level_of(conn, event_id) == ("worth_checking", "worth_checking")


def test_stolen_passwords_stay_act_now_whatever_the_software(conn):
    event_id = store(
        conn,
        record(
            "bleepingcomputer",
            "Acme Forum breached, hackers stole user passwords",
            "Hackers breached Acme Forum and stole usernames and hashed passwords.",
        ),
    )
    assert level_of(conn, event_id) == ("act_now", "act_now")


# --- steps -------------------------------------------------------------------------------------


def test_a_workplace_flaw_leads_with_telling_the_it_team(conn):
    event_id = store(conn, kev("IBM", "Aspera Faspex", "Incorrect Authorization"))
    playbook, steps = steps_of(conn, event_id)
    assert playbook == "workplace-software"
    assert steps[0]["id"] == "tell-your-it-team"
    assert "Aspera Faspex" in steps[0]["detail"]
    assert not any(s["id"] == "update-now" for s in steps)


def test_a_flaw_in_a_product_people_use_leads_with_updating_it(conn):
    event_id = store(conn, kev("Microsoft", "Windows", "Privilege Escalation"))
    playbook, steps = steps_of(conn, event_id)
    assert playbook == "software-update"
    assert steps[0]["title"] == "Update Windows now"


def test_a_platform_named_in_an_apps_headline_is_not_the_product(conn):
    # Event 72 on local data: the bug is in WhatsApp's Android app, so WhatsApp is the product.
    event_id = store(
        conn,
        record(
            "thehackernews",
            "WhatsApp Patches 3 Security Flaws, Including Android Bug Suspected of Use in Scams",
            "Meta-owned WhatsApp has addressed security vulnerabilities, including one impacting"
            " its Android app.",
        ),
    )
    roles = storage.get_event(conn, event_id).roles
    assert [p.name for p in roles.products] == ["WhatsApp"]
    assert [v.name for v in roles.vendors] == ["Meta"]
    _, steps = steps_of(conn, event_id)
    assert steps[0]["title"] == "Update WhatsApp from your app store"
    assert not any("Android" in s["title"] for s in steps)


def test_a_maker_patching_its_own_platform_keeps_it(conn):
    event_id = store(
        conn, record("bleepingcomputer", "Google patches Android bug used in attacks", "")
    )
    roles = storage.get_event(conn, event_id).roles
    assert [p.name for p in roles.products] == ["Android"]


def test_a_company_patching_a_platform_bug_names_no_product(conn):
    # Meta makes several apps; which one is not said, so no product is guessed.
    event_id = store(
        conn, record("bleepingcomputer", "Meta Patches iOS Bug Exploited in Scams", "")
    )
    roles = storage.get_event(conn, event_id).roles
    assert roles.products == ()
    _, steps = steps_of(conn, event_id)
    assert "iOS" not in " ".join(s["title"] + s["detail"] for s in steps)


def test_words_that_are_not_a_name_are_never_the_product(conn):
    event_id = store(
        conn,
        record(
            "thehackernews",
            "Attackers' AI Agents Found a Zero-Day in Medical-Imaging Software and Gained Root"
            " Access",
            "Hackers used AI agents to find a previously unknown flaw in an open-source medical"
            " imaging server.",
        ),
        record("darkreading", "AI Agents Zip From Flaw Discovery to Root Access in 11 Minutes"),
    )
    names = [p.name for p in storage.get_event(conn, event_id).roles.products]
    assert not {"Gained Root Access", "AI Agents Zip From", "Medical-Imaging Software"} & set(names)


# --- one order for the levels ------------------------------------------------------------------


def test_both_halves_order_and_rank_the_levels_the_same_way():
    assert tuple(verdict.LEVELS) == config.VERDICT_LEVELS
    assert verdicts.ORDER[:-1] == config.VERDICT_LEVELS
    assert verdict.RANK == verdicts.RANK
    assert verdict.LEVELS == {k: verdicts.LABELS[k] for k in config.VERDICT_LEVELS}
