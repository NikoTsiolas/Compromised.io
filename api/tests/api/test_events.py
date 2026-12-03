"""HTTP API seam: FastAPI test client against the test database."""

from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient

from compromised import sources
from compromised.api import create_app
from compromised.pipeline import ingest, msrc
from tests.samples import real_sample, sample_source, synthetic_sample

FETCHED_AT = datetime(2026, 11, 26, 14, 54, 7, tzinfo=UTC)
FLIGHT_CENTRE = (
    "Australia’s Flight Centre Data Breach Exposes Customer Records and Passport Details"
)
ONEPASSWORD_SA = "1Password Hacked: Customer Names and Emails Copied, Vaults Untouched"
ONEPASSWORD_BC = "1Password customer data stolen after employee GitHub account breach"
FIFA = "FIFA says hackers accessed ‘limited set of personal and business information’"
DOTNET = "Attackers Target .NET Developers With Poisoned Job Assessments"
WINDOWS_ZERO_DAY = "[Synthetic test item] Windows zero-day exploited in attacks"
CHROME_CRITICAL = "[Synthetic test item] Critical Chrome flaw fixed in security update"


@pytest.fixture
def client(conn, database_url):
    for source_id in ("bleepingcomputer", "therecord", "securityaffairs", "darkreading"):
        body = real_sample(f"{source_id}.xml")
        ingest(conn, sample_source(source_id), body, fetched_at=FETCHED_AT)
    ingest(
        conn,
        sample_source("ransomware-live"),
        real_sample("ransomware-live.xml"),
        fetched_at=FETCHED_AT,
    )
    ingest(
        conn,
        sample_source("securityweek"),
        synthetic_sample("vulnerability-gate.xml"),
        fetched_at=FETCHED_AT,
    )
    with TestClient(create_app(database_url=database_url)) as test_client:
        yield test_client


def titles(response):
    assert response.status_code == 200, response.text
    return [e["title"] for e in response.json()["events"]]


def test_the_default_listing_is_the_all_tab_newest_first_and_the_cursor_keeps_the_tab(client):
    first = client.get("/v1/events", params={"limit": 2})
    # The 1Password event takes the time and headline of its earliest source.
    assert titles(first) == [FLIGHT_CENTRE, ONEPASSWORD_BC]

    second = client.get("/v1/events", params={"limit": 2, "cursor": first.json()["next_cursor"]})
    assert titles(second) == [FIFA, DOTNET]

    third = client.get("/v1/events", params={"limit": 2, "cursor": second.json()["next_cursor"]})
    # The synthetic items are dated 2 November, older than every real one.
    assert titles(third) == [WINDOWS_ZERO_DAY, CHROME_CRITICAL]
    assert titles(client.get("/v1/events", params={"tab": "all"})) == [
        FLIGHT_CENTRE,
        ONEPASSWORD_BC,
        FIFA,
        DOTNET,
        WINDOWS_ZERO_DAY,
        CHROME_CRITICAL,
    ]


def test_each_tab_filters_the_feed(client):
    def tab(name):
        return titles(client.get("/v1/events", params={"tab": name}))

    assert tab("breaches") == [FLIGHT_CENTRE, ONEPASSWORD_BC, FIFA]
    assert tab("ransomware") == [
        "Metaencryptor claims Exceptional Healthcare Inc. as a ransomware victim",
        "Orova claims Technology Investment Joint Stock Company TACORP as a ransomware victim",
        "Orova claims E Xing Precision Design as a ransomware victim",
    ]
    assert tab("under-attack") == [WINDOWS_ZERO_DAY]
    assert tab("update-now") == [WINDOWS_ZERO_DAY, CHROME_CRITICAL]
    assert tab("research") == [
        "SYS010 malware abuses browser management to spy on Gmail, Outlook",
        "Cyprus Becomes Espionage Target for Iranian Hackers",
        "Microsoft: China’s Salt Typhoon hackers are using Artex",
    ]
    # Trending is a ranking, tested in test_trending.py.


def test_commentary_appears_in_no_tab(client):
    commentary = {
        "UK’s long-awaited National Cyber Action Plan delayed until December",
        "It's a Bot World. We're Just Living in It",
    }
    for tab in ("all", "breaches", "ransomware", "under-attack", "update-now", "research"):
        assert not commentary & set(titles(client.get("/v1/events", params={"tab": tab})))


def test_events_carry_category_commentary_flag_organization_and_logo_key(client):
    [event] = [
        e
        for e in client.get("/v1/events", params={"tab": "breaches"}).json()["events"]
        if e["title"] == ONEPASSWORD_BC
    ]
    assert {
        k: event[k]
        for k in event
        if k
        not in {
            "id",
            "sources",
            "source_count",
            "published_at",
            "trust",
            "image",
            "investigating",
            "roles",
        }
    } == {
        "headline": ONEPASSWORD_BC,
        "title": ONEPASSWORD_BC,
        "first_seen_at": "2026-11-26T14:54:07Z",
        "category": "data_breach",
        "category_label": "Data breach",
        "commentary": False,
        "affected_organization": "1Password",
        "organization_key": "1password",
        "organization_vendor": None,
        "organization_domain": "1password.com",
        "logo_key": "1password",
        "tabs": ["all", "breaches"],
        # Ingested without an enricher (rules only, #8).
        "summary": None,
        "action_line": None,
        "enrichment": "rules",
        # Search terms (#10): the employee's GitHub account "was hacked".
        "cves": [],
        "threat_actors": [],
        "attack_vector": "Compromised account",
        "organization_confidence": "strong",
        "organization_hit": True,
        "release": None,
        # Incident truth (#22).
        "event_type": "breach",
        "event_type_label": "Breach",
        "is_incident": True,
        # Real counts, none yet (docs/api-incident-substance.md).
        "views": 0,
        "reactions": {
            "useful": 0,
            "not_useful": 0,
            "thanks": 0,
            "surprised": 0,
            "angry": 0,
            "done": 0,
        },
        # The 1Password story says customer data was stolen: worth checking, by the rules.
        "verdict": {
            **event["verdict"],
            "level": "worth_checking",
            "ai_assisted": False,
            "model": None,
        },
        "date_kind": "reported",  # a press report's date, not a catalog listing
        "first_step": {
            "id": "confirm-official-notice",
            "title": "Check whether 1Password says you are affected",
        },
        "plain_summary": None,  # only for entries of CISA's catalog
        "action_plain": None,
    }
    assert [(v["name"], v["evidence"]) for v in event["roles"]["victims"]] == [
        ("1Password", "1Password customer data stolen")
    ]

    claim = client.get("/v1/events", params={"tab": "ransomware", "limit": 1}).json()["events"][0]
    assert (
        claim["affected_organization"],
        claim["organization_key"],
        claim["logo_key"],
        claim["organization_domain"],
    ) == ("Exceptional Healthcare Inc.", None, None, None)


def test_an_event_lists_every_source_earliest_first_with_its_count(client):
    [event] = [e for e in client.get("/v1/events").json()["events"] if e["title"] == ONEPASSWORD_BC]

    assert event["source_count"] == 2
    assert [
        {k: s[k] for k in ("publisher", "url", "headline", "published_at")}
        for s in event["sources"]
    ] == [
        {
            "publisher": "BleepingComputer",
            "url": (
                "https://www.bleepingcomputer.com/news/security/"
                "1password-customer-data-stolen-after-employee-github-account-breach/"
            ),
            "headline": ONEPASSWORD_BC,
            "published_at": "2026-11-25T21:33:33Z",
        },
        {
            "publisher": "Security Affairs",
            "url": (
                "https://securityaffairs.com/204031/cyber-crime/"
                "1password-hacked-customer-names-and-emails-copied-vaults-untouched.html"
            ),
            "headline": ONEPASSWORD_SA,
            "published_at": "2026-11-26T09:42:47Z",
        },
    ]
    assert all(isinstance(s["record_id"], int) for s in event["sources"])


def test_the_tabs_are_listed_in_reading_order_with_their_labels(client):
    response = client.get("/v1/tabs")

    assert response.status_code == 200
    assert response.json() == [
        {"id": "all", "label": "All"},
        {"id": "breaches", "label": "Breaches"},
        {"id": "ransomware", "label": "Ransomware"},
        {"id": "under-attack", "label": "Under attack"},
        {"id": "update-now", "label": "Update now"},
        {"id": "research", "label": "Research"},
        {"id": "trending", "label": "Trending"},
    ]


def test_an_unknown_tab_is_a_client_error(client):
    assert client.get("/v1/events", params={"tab": "everything"}).status_code == 422


def test_a_malformed_cursor_is_a_client_error(client):
    response = client.get("/v1/events", params={"cursor": "not-a-cursor"})
    assert response.status_code == 400


def test_page_size_is_bounded(client):
    assert client.get("/v1/events", params={"limit": 0}).status_code == 422
    assert client.get("/v1/events", params={"limit": 101}).status_code == 422


# --- trust (#7) ---------------------------------------------------------------------------------


def test_every_event_carries_its_label_score_and_source_names_together(client):
    events = client.get("/v1/events", params={"limit": 100, "tab": "all"}).json()["events"]
    events += client.get("/v1/events", params={"tab": "ransomware"}).json()["events"]

    assert "score" not in events[0]  # never a bare top-level score
    for event in events:
        trust = event["trust"]
        assert set(trust) == {"status", "label", "score", "sources"}
        assert trust["label"] and trust["sources"] and 0 <= trust["score"] <= 100


def test_an_events_trust_is_its_status_label_score_and_the_outlets_counted(client):
    by_title = {
        e["title"]: e for e in client.get("/v1/events", params={"limit": 100}).json()["events"]
    }

    assert by_title[ONEPASSWORD_BC]["trust"] == {
        "status": "reported",
        "label": "Reported by 2 news outlets",
        "score": 60,
        "sources": ["BleepingComputer", "Security Affairs"],
    }
    claim = client.get("/v1/events", params={"tab": "ransomware", "limit": 1}).json()["events"][0]
    assert claim["trust"] == {
        "status": "claimed",
        "label": "Claimed by attackers, not confirmed",
        "score": 20,
        "sources": ["Ransomware.live"],
    }


def test_the_scoring_rules_state_the_formulas_numbers_and_every_sources_weight(client):
    response = client.get("/v1/scoring")

    assert response.status_code == 200
    rules = response.json()
    # The anchors agreed in docs/wiki/trust-labels-and-score.md.
    assert {k: v for k, v in rules.items() if k not in {"sources", "trending"}} == {
        "claim_only": 20,
        "one_outlet": 50,
        "per_extra_outlet": 10,
        "press_cap": 80,
        "official": 90,
        "official_and_press": 100,
        "disputed": 10,
    }
    assert len(rules["sources"]) == 14
    assert {"name": "Ransomware.live", "tier": "attacker_claim", "weight": 20} in rules["sources"]
    assert {"name": "The Record", "tier": "press", "weight": 50} in rules["sources"]
    assert {"name": "CISA", "tier": "official", "weight": 90} in rules["sources"]
    # Trending (#10): the window and half-life of its recency decay.
    assert rules["trending"] == {"window_hours": 72, "half_life_hours": 24}


# --- publisher images (#9) ----------------------------------------------------------------------


FIFA_IMAGE = (
    "https://cms.therecord.media/uploads/"
    "fifa_sign_wc_final_202655407277531_c63256a9d9_o_77bc61d70a.jpg"
)


def _event(client, title, tab="all"):
    events = client.get("/v1/events", params={"tab": tab, "limit": 100}).json()["events"]
    return next(e for e in events if e["title"] == title)


def test_an_event_carries_its_publishers_feed_image_with_the_publishers_name(client):
    assert _event(client, FIFA)["image"] == {"url": FIFA_IMAGE, "publisher": "The Record"}
    # BleepingComputer's feed has no images.
    assert _event(client, ONEPASSWORD_BC)["image"] is None


def test_dark_readings_images_are_off_by_default_so_its_events_use_tiles(client):
    # Its stock photos include imagery Niko banned (hooded figures); the registry switches its
    # images off. Its feed still offers one for this story, and it is kept, never shown.
    assert sources.by_id("darkreading").publisher_images is False
    assert _event(client, DOTNET)["image"] is None


def test_attacker_claims_never_carry_an_image(client):
    events = client.get("/v1/events", params={"tab": "ransomware", "limit": 100}).json()["events"]
    assert events and all(e["image"] is None for e in events)


def test_one_switch_turns_publisher_images_off_everywhere(conn, database_url, monkeypatch):
    ingest(conn, sample_source("therecord"), real_sample("therecord.xml"), fetched_at=FETCHED_AT)
    monkeypatch.setenv("PUBLISHER_IMAGES", "off")
    with TestClient(create_app(database_url=database_url)) as off:
        for tab in ("all", "research"):
            events = off.get("/v1/events", params={"tab": tab}).json()["events"]
            assert events and all(e["image"] is None for e in events)


def test_publisher_images_can_be_switched_off_for_one_source(client, monkeypatch, database_url):
    assert _event(client, FIFA)["image"] is not None
    monkeypatch.setenv("PUBLISHER_IMAGES_OFF_FOR", "therecord")
    with TestClient(create_app(database_url=database_url)) as off:
        assert _event(off, FIFA)["image"] is None


def test_an_event_about_a_product_names_its_vendor_so_watching_the_vendor_finds_it(client):
    # The Feed's Watching filter matches a watched "Microsoft" against Windows posts too (#14),
    # as the lookup does; the vendor comes from the alias catalog.
    windows = _event(client, "[Synthetic test item] Windows zero-day exploited in attacks")
    onepassword = _event(
        client, "1Password customer data stolen after employee GitHub account breach"
    )

    assert (windows["affected_organization"], windows["organization_vendor"]) == (
        "Windows",
        "Microsoft",
    )
    assert onepassword["organization_vendor"] is None


# --- a post's sources, one at a time (#19) ------------------------------------------------------


def test_each_source_carries_its_own_feed_image_and_whether_it_is_an_attacker_claim(client):
    fifa = _event(client, FIFA)
    assert [(s["publisher"], s["image"], s["claim"]) for s in fifa["sources"]] == [
        ("The Record", {"url": FIFA_IMAGE, "publisher": "The Record"}, False)
    ]
    # BleepingComputer's feed has no images, so that source has none either.
    onepassword = _event(client, ONEPASSWORD_BC)
    bleeping = next(s for s in onepassword["sources"] if s["publisher"] == "BleepingComputer")
    assert bleeping["image"] is None and bleeping["claim"] is False


def test_an_attacker_claim_source_is_marked_and_never_carries_an_image(client):
    events = client.get("/v1/events", params={"tab": "ransomware", "limit": 100}).json()["events"]
    claims = [s for e in events for s in e["sources"] if s["publisher"] == "Ransomware.live"]
    assert claims and all(s["claim"] is True and s["image"] is None for s in claims)


def test_an_event_is_under_investigation_only_when_a_source_says_so_in_its_own_words(client):
    # Security Affairs: "Australia's Flight Centre is investigating a third-party breach ..."
    assert _event(client, FLIGHT_CENTRE)["investigating"] is True
    for title in (ONEPASSWORD_BC, DOTNET, WINDOWS_ZERO_DAY):
        assert _event(client, title)["investigating"] is False
    # Attacker claims never set it, whatever they say.
    events = client.get("/v1/events", params={"tab": "ransomware", "limit": 100}).json()["events"]
    assert all(e["investigating"] is False for e in events)


def test_a_release_and_an_organisation_hit_carry_their_new_fields(conn, database_url):
    # Real samples (#21): a month of Microsoft entries and the misnamed Q-Dir story.
    fetched = datetime(2026, 11, 28, 19, 54, 32, tzinfo=UTC)
    ingest(
        conn,
        sources.by_id("msrc-update-guide"),
        real_sample("msrc-month-2026-11.xml"),
        fetched_at=fetched,
        ratings=msrc.parse_ratings(real_sample("msrc-month-2026-11-sug.json")),
    )
    ingest(
        conn,
        sample_source("bleepingcomputer"),
        real_sample("bleepingcomputer-misnamed.xml"),
        fetched_at=fetched,
    )
    with TestClient(create_app(database_url=database_url)) as client:
        events = client.get("/v1/events", params={"limit": 100}).json()["events"]
        by_title = {e["title"]: e for e in events}
        windows = by_title[
            "Microsoft's security updates for Windows, 10 November 2026: 33 critical flaws"
        ]
        assert windows["release"]["kind"] == "patch_release"
        assert windows["release"]["summary"].startswith("33 flaws rated critical by Microsoft")
        assert len(windows["cves"]) == windows["source_count"] == 33
        assert (windows["organization_confidence"], windows["organization_hit"]) == (
            "strong",
            False,
        )
        qdir = by_title["Q-Dir and DesktopOK Windows utilities compromised to push Python RAT"]
        assert qdir["release"] is None
        assert (qdir["organization_confidence"], qdir["organization_hit"]) == ("weak", False)
        page = client.get(f"/v1/events/{windows['id']}").json()
        assert page["release"] == windows["release"]


def test_an_event_carries_the_web_address_whose_logo_readers_know(client):
    # #20: the web app asks the logo service for this address; a product with its own site and
    # mark has its own (Windows), and it comes from the catalog, never from headline text.
    windows = _event(client, "[Synthetic test item] Windows zero-day exploited in attacks")
    detail = client.get(f"/v1/events/{windows['id']}").json()

    assert windows["organization_domain"] == "windows.com"
    assert detail["organization_domain"] == "windows.com"
