"""The "Under investigation" note (#19): set only by a narrow wording rule on a source's own
text, like the "disputed" guard. A missed investigation leaves the note off; a false one would
tell readers something no source said, so the rule asks for an investigation of an incident in
plain words and nothing looser."""

import pytest

from compromised.pipeline.verifier import under_investigation


@pytest.mark.parametrize(
    "text",
    [
        "Australia's Flight Centre is investigating a third-party breach that exposed records",
        "Flight Centre Travel Group is investigating a cyber incident involving a booking system",
        "The company said it is investigating the incident with outside experts",
        "Acme launched an investigation into the security incident on Tuesday",
        "An investigation into the breach is ongoing",
        "FIFA says it is working with law enforcement to investigate a recent breach",
        "The investigation is still underway, the hospital said",
        "Contoso has opened an investigation after a ransomware attack",
    ],
)
def test_a_source_saying_an_incident_is_being_investigated_sets_the_note(text):
    assert under_investigation(text)


@pytest.mark.parametrize(
    "text",
    [
        # Investigations of something else, or by someone else, or the word alone
        "Researchers investigated a new phishing technique",
        "In-depth security news and investigation",
        "Police investigate a burglary at the data centre's car park",
        "Investigative reporting on ransomware gangs",
        "The investigation concluded that no data was taken",
        "An investigation found the breach was caused by a misconfigured server",
        # No investigation named at all
        "Acme confirms data breach affecting 2 million customers",
        "Hackers claim attack on Contoso",
    ],
)
def test_other_wording_never_sets_the_note(text):
    assert not under_investigation(text)
