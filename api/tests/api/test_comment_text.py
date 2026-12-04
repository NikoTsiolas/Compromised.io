"""Unit seam: the comment text filter (compromised.comment_text, docs/api-comments.md).

Niko's rules, 2026-12-03: "we should have no links at all" and "absolutely no personal details".
The filter refuses links, email addresses, phone numbers and other personal identifiers,
including written-out and disguised forms, and errs toward refusing. The repository is public,
so these cases are the ones a reader who has read the rules would try.
"""

import pytest

from compromised import comment_text
from compromised.comment_text import check

# --- allowed -----------------------------------------------------------------------------------


@pytest.mark.parametrize(
    "text",
    [
        "I had an account with them and changed my password last night.",
        "Their notice went out on 2026-12-03 and said 1,200,000 customers were affected.",
        "CVE-2026-12345 was patched in version 4.2.1, so update.",
        "Does anyone know if the app on Android is affected too?",
        "Got the email from them today. Not sure what to do with it",
        "The U.S. office said nothing, e.g. no word on card numbers.",
        "Thanks, this was clear.\nThe steps helped.",
        "It's 50% off at the moment, which is suspicious timing!",
        "I called their support line and they had no idea.",
    ],
)
def test_ordinary_comments_are_allowed(text):
    assert check(text) is None, text


# --- links -------------------------------------------------------------------------------------


@pytest.mark.parametrize(
    "text",
    [
        "see https://example.com/notice",
        "see http://example.com",
        "hxxps://example[.]com/x",
        "go to www.example.com",
        "go to example.com for details",
        "go to Example.COM",
        "bit.ly/3abcde",
        "t.me/somechannel",
        "discord.gg/abcd",
        "example . com",
        "example dot com",
        "example (dot) com",
        "example [dot] com",
        "example[.]com",
        "example{.}org",
        "example DOT net",
        "e x a m p l e . c o m",
        "w w w example",
        "h t t p s colon slash slash",
        "visit examplecom (put a dot before com)",
        "example。com",  # ideographic full stop
        "example．com",  # fullwidth full stop
        "exаmple.com",  # Cyrillic а
        "ftp://files.example.net",
        "abcdefghij.onion",
        "192.168.1.20",
        "check my site: mysite dot io",
        "magnet:?xt=urn:btih:abc",
        "<a href=x>click</a>",
        "[click](something)",
    ],
)
def test_links_in_any_form_are_refused(text):
    refusal = check(text)
    assert refusal is not None, text
    assert refusal.rule in {"link", "markup"}


# --- email addresses and handles ----------------------------------------------------------------


@pytest.mark.parametrize(
    "text",
    [
        "mail me: name@example.com",
        "name @ example . com",
        "name (at) example (dot) com",
        "name [at] example [dot] com",
        "name at example dot com",
        "name＠example.com",  # fullwidth @
        "follow @someone",
        "my email is name at provider",
    ],
)
def test_email_addresses_and_handles_are_refused(text):
    refusal = check(text)
    assert refusal is not None, text
    assert refusal.rule in {"email", "link", "personal"}


# --- phone numbers and long numbers ------------------------------------------------------------


@pytest.mark.parametrize(
    "text",
    [
        "call 555 123 4567",
        "call +44 20 7946 0958",
        "(555) 123-4567",
        "555.123.4567",
        "5551234567",
        "five five five one two three four five six seven",
        "0 7 7 0 0 9 0 0 1 2 3",
        "my card is 4111 1111 1111 1111",
        "５５５１２３４５６７",  # fullwidth digits
        "five5five1two3four5six7",
    ],
)
def test_phone_numbers_and_long_numbers_are_refused(text):
    refusal = check(text)
    assert refusal is not None, text
    assert refusal.rule == "number"


# --- other personal details --------------------------------------------------------------------


@pytest.mark.parametrize(
    "text",
    [
        "I live at 42 Acacia Avenue",
        "My address is 12 High Street",
        "post code SW1A 1AA",
        "IBAN GB33BUKB20201555555555",
        "send to 0x52908400098527886E0F7030069857D2E4169EE7",
        "bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq",
        "DM me for details",
        "message me on telegram",
        "contact me if you were hit too",
        "whatsapp me",
        "my number is below",
    ],
)
def test_other_personal_details_and_contact_requests_are_refused(text):
    assert check(text) is not None, text


# --- hidden characters, markup and length --------------------------------------------------------


@pytest.mark.parametrize(
    "text",
    [
        "exam\u200bple.com",  # zero-width space inside a domain
        "plain text\u202eeulav",  # right-to-left override
        "bell\x07",
        "soft\u00adhyphen",
    ],
)
def test_hidden_and_control_characters_are_refused(text):
    refusal = check(text)
    assert refusal is not None
    assert refusal.rule in {"hidden", "link"}


def test_length_and_empty_text():
    assert check("").rule == "empty"
    assert check("   \n ").rule == "empty"
    assert check("a" * comment_text.MAX_LENGTH) is None
    assert check("a" * (comment_text.MAX_LENGTH + 1)).rule == "length"
    assert check("line\n" * 30).rule == "length"  # at most MAX_LINES lines


def test_every_refusal_has_a_plain_reason():
    for rule, reason in comment_text.REASONS.items():
        assert reason.endswith(".") and len(reason) < 200, rule
    assert check("see example.com").reason == comment_text.REASONS["link"]


def test_text_is_stored_as_written_after_tidying():
    assert comment_text.tidy("  two   spaces\r\nkept lines  ") == "two spaces\nkept lines"
