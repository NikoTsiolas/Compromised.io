"""The curated alias dictionary is data (src/compromised/data/catalog.json), not code."""

import json
import re
from importlib import resources

from compromised import catalog


def raw_catalog():
    return json.loads(
        resources.files("compromised").joinpath("data", "catalog.json").read_text("utf-8")
    )


def test_every_entry_has_a_logo_key_a_people_use_flag_and_at_least_one_alias():
    entries = raw_catalog()["organizations"]

    assert len(entries) >= 300
    for entry in entries:
        # "everyday" is optional (False only for what people use inside something else, WebKit).
        assert set(entry) - {"everyday"} == {
            "key",
            "name",
            "aliases",
            "vendor",
            "people_use",
            "logo",
            "domain",
            "country",
        }, entry
        assert isinstance(entry["country"], str), entry["key"]
        assert isinstance(entry["people_use"], bool), entry["key"]
        assert isinstance(entry["logo"], str) and entry["logo"], entry["key"]
        assert entry["aliases"], entry["key"]


# A bare hostname: lowercase labels of letters, digits and inner hyphens, at least one dot, a
# letter-only top-level label; no scheme, "www.", port, path, query or trailing dot.
BARE_HOSTNAME = re.compile(r"^(?!www\.)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$")


def test_every_domain_is_a_bare_hostname_or_empty():
    # #20: the web app builds the logo service's address from this field, so anything but a
    # hostname (a URL, a path, a stray space) would ask for the wrong logo or none.
    entries = raw_catalog()["organizations"]
    filled = [e for e in entries if e["domain"]]
    assert len(filled) >= 300
    for e in entries:
        assert isinstance(e["domain"], str), e["key"]
        assert e["domain"] == "" or BARE_HOSTNAME.match(e["domain"]), (e["key"], e["domain"])
    for bad in (
        "https://microsoft.com",
        "www.microsoft.com",
        "microsoft.com/",
        "Microsoft.com",
        "microsoft",
        "microsoft.com.",
        " microsoft.com",
        "-x.com",
        "x.com:443",
    ):
        assert not BARE_HOSTNAME.match(bad), bad


def test_products_map_to_the_logo_their_readers_know():
    domains = {o.key: o.domain for o in catalog.load().organizations}
    assert domains["microsoft"] == "microsoft.com"
    assert domains["windows"] == "windows.com"
    # Brandfetch has no icon of Office's own; office.com gives Microsoft's, so say so plainly.
    assert domains["microsoft-office"] == "microsoft.com"
    assert domains["chrome"] == "chrome.com"
    assert domains["1password"] == "1password.com"
    # A product with no icon of its own wears its vendor's logo.
    assert domains["microsoft-teams"] == "microsoft.com"
    # Safari has no icon of its own at Brandfetch: it wears its maker's (logos coverage, 2026-12-04).
    assert domains["safari"] == "apple.com"


def test_keys_are_unique_vendors_exist_and_no_alias_points_at_two_entries():
    entries = raw_catalog()["organizations"]
    keys = [e["key"] for e in entries]
    owners: dict[str, set[str]] = {}
    for e in entries:
        for alias in e["aliases"]:
            owners.setdefault(alias.casefold(), set()).add(e["key"])

    assert len(keys) == len(set(keys))
    assert {e["vendor"] for e in entries if e["vendor"]} <= set(keys)
    assert {alias: keys for alias, keys in owners.items() if len(keys) > 1} == {}


def test_the_products_named_in_the_wiki_are_on_the_people_use_list():
    people_use = {o.name for o in catalog.load().organizations if o.people_use}

    assert {"Windows", "iPhone", "Android", "Chrome", "TP-Link", "Netgear", "WhatsApp"} <= (
        people_use
    )


def test_ordinary_words_that_are_also_brand_names_do_not_match_on_their_own():
    found = catalog.load().first_in

    assert found("Attackers Target .NET Developers With Poisoned Job Assessments").name == ".NET"
    assert found("A Ring of Scammers Sends an Early Signal to X") is None


def test_a_bare_country_name_is_never_an_organization_but_a_named_national_body_is():
    cat = catalog.load()
    for country in ("Switzerland", "switzerland", "China", "United States", "Brazil", "Norway"):
        assert cat.is_not_organization(country), country
    # A national body with a name of its own is an organization a story can be about.
    for body in ("US Treasury", "FinCEN", "Swiss Post", "Bank of England"):
        assert not cat.is_not_organization(body), body


def test_the_country_list_covers_every_un_member_state():
    countries = raw_catalog()["countries"]
    assert len(countries) >= 193
    assert len({c.casefold() for c in countries}) == len(countries)
    # Countries live in their own list, not among the reporters and agencies.
    assert not {c.casefold() for c in countries} & {
        n.casefold() for n in raw_catalog()["not_organizations"]
    }


def test_every_country_the_catalog_names_has_a_point_on_the_globe():
    # #18: a country code with no representative point would silently count as not placed.
    from compromised import incident_log

    codes = {o.country for o in catalog.load().organizations if o.country}
    assert codes
    assert codes <= set(incident_log.countries())
    assert all(len(c) == 2 and c.isupper() for c in codes)


def test_a_product_is_placed_where_its_vendor_is_based():
    windows = catalog.load().by_key("windows")
    microsoft = catalog.load().by_key("microsoft")
    assert windows.country == microsoft.country == "US"


def test_names_known_only_from_incidents_can_carry_a_checked_domain():
    # Logos coverage (2026-12-04): a few notable organisations named by incidents are not catalog
    # entries (so a headline never matches them), but their logo address is known.
    cat = catalog.load()
    assert cat.domain_by_name("FIFA") == "fifa.com"
    assert cat.domain_by_name("fifa") == "fifa.com"
    assert cat.domain_by_name("Acme Travel") is None
    for name, domain in raw_catalog()["domains_by_name"].items():
        assert BARE_HOSTNAME.match(domain), (name, domain)
        assert cat.resolve(name) is None, name


def test_every_everyday_service_has_a_logo_address():
    # Logos coverage (2026-12-04): the services ordinary people use must each name the web address
    # their logo is asked for by, so none shows an empty space; the browser check (/logo-check) then
    # says which of them Brandfetch draws in colour.
    entries = raw_catalog()["organizations"]
    everyday = [e for e in entries if e["people_use"] and e.get("everyday", True)]
    assert len(everyday) >= 300
    assert [e["name"] for e in everyday if not e["domain"]] == []
    # and the checked list the brief asked for is in it, by name
    names = {e["name"] for e in entries}
    for wanted in (
        "Amazon",
        "Chrome",
        "Gmail",
        "Outlook",
        "Windows",
        "iOS",
        "Android",
        "WhatsApp",
        "Instagram",
        "PayPal",
        "Netflix",
        "Spotify",
        "Tesco",
        "JPMorgan Chase",
        "Barclays",
        "Revolut",
        "Uber Eats",
        "Ryanair",
        "Steam",
        "Slack",
        "Dropbox",
        "1Password",
        "Vodafone",
    ):
        assert wanted in names, wanted


def test_the_picker_s_first_screen_is_48_everyday_services_one_per_logo():
    raw = raw_catalog()
    first = raw["picker_first"]
    by_key = {e["key"]: e for e in raw["organizations"]}
    assert len(first) == len(set(first)) == 48
    for key in first:
        e = by_key[key]
        assert e["people_use"] and e.get("everyday", True) and e["domain"], key
    assert len({by_key[k]["domain"] for k in first}) == 48
