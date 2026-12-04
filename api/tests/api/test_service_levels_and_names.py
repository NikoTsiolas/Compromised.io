"""HTTP API seam: the service picker finds every organisation with an evidenced incident and
leads with services people use, a service tile carries the highest verdict among the incidents
that involve it, and a CISA catalog entry's date is labelled as a listing date (2026-12-02
audits: phone #5, desktop #12 and #19).

Stories are synthetic; Acme names are fake.
"""

from tests.api.accounts import sign_in
from tests.pipeline.test_audit_substance import ingest
from tests.pipeline.test_incident_substance import record, store


def names(api):
    response = api.get("/v1/lookup/names")
    assert response.status_code == 200
    return response.json()["names"]


def test_an_organisation_with_an_evidenced_incident_is_in_the_picker(api, conn):
    store(
        conn,
        record(
            "securityaffairs",
            "Acme Travel confirms data breach",
            "Acme Travel says hackers stole customers' names and passport details.",
        ),
    )
    found = [n for n in names(api) if n["name"] == "Acme Travel"]
    assert found == [
        {
            "key": "log:acme-travel",
            "name": "Acme Travel",
            "aliases": [],
            "logo_key": None,
            "domain": None,
            "people_use": False,
            "from_incidents": True,
        }
    ]


def test_the_picker_leads_with_services_people_use(api):
    listed = names(api)
    flags = [n["people_use"] for n in listed if not n["from_incidents"]]
    assert flags == sorted(flags, reverse=True)
    assert listed[0]["people_use"] is True


def test_a_service_tile_carries_the_highest_verdict_of_its_incidents(api, conn, mail_dir):
    reader = sign_in(api, mail_dir, "tiles@example.com")
    api.post("/v1/account/services", json={"key": "microsoft-office"}, headers=reader.headers())
    api.post("/v1/account/services", json={"name": "Corner Bakery"}, headers=reader.headers())
    ingest(conn, 418, 134)  # an Office flaw (Worth checking) and an exploited Outlook one
    listed = api.get("/v1/account/services", headers=reader.headers()).json()["services"]
    office, bakery = listed
    assert office["level"] == "act_now"
    assert bakery["level"] is None


def test_a_catalog_entrys_date_is_its_listing_date(api, conn):
    event_id = ingest(conn, 414)[0]
    page = api.get(f"/v1/events/{event_id}").json()
    assert page["date_kind"] == "listed"
    press = store(conn, record("bleepingcomputer", "Acme Retail confirms data breach", "x"))
    assert api.get(f"/v1/events/{press}").json()["date_kind"] == "reported"


def test_a_notable_organisation_known_only_from_incidents_carries_its_checked_domain(api, conn):
    # Logos coverage (2026-12-04): its logo address comes from the catalog's hand-checked
    # "domains_by_name", never from the name itself.
    store(
        conn,
        record(
            "securityaffairs",
            "FIFA confirms data breach",
            "FIFA says hackers stole the names and email addresses of ticket buyers.",
        ),
    )
    [fifa] = [n for n in names(api) if n["name"] == "FIFA"]
    assert (fifa["from_incidents"], fifa["domain"]) == (True, "fifa.com")
