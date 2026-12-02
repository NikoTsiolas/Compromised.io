"""Pipeline seam (#22): agreement with the hand-reviewed set of real stored records
(tests/hand_reviewed.py, fixtures/real/hand-reviewed.json).

The figures measured on 2026-12-01 are the floor: a change that lowers them fails here. The rules
were written against the development records only; the 27 held-out records were scored once, at
the end, and are reported in docs/wiki/feed-scope-and-sources.md with every disagreement.
"""

from tests import hand_reviewed

# The outside review's examples (record ids in the hand-reviewed set).
NAMED = {
    62: "OpenAI and Cisco unveil a tool",
    56: "Okta's threat intelligence links a group to a leak site",
    44: "13 malicious NuGet packages (The Hacker News)",
    84: "the same campaign (Dark Reading)",
    19: "OpenAI warns of usage limits",
    49: "a court story about a former OpenAI employee",
    58: "a Google researcher's finding about .NET files",
}


def outcomes():
    return {o.case.record_id: o for o in hand_reviewed.run(hand_reviewed.pipeline_predict)}


def test_the_reviews_examples_come_out_right():
    found = outcomes()
    for record_id in NAMED:
        assert found[record_id].agrees, (record_id, found[record_id].event_type)
    assert found[56].roles["reporters"] == ["Okta"]
    assert found[58].role_ok("reporters")
    assert found[62].event_type == "announcement"
    assert set(found[62].roles["vendors"]) == {"OpenAI", "Cisco"}


def test_no_record_gets_a_victim_the_hand_review_does_not_give():
    for o in outcomes().values():
        expected = {
            s.replace("’", "'").casefold()
            for spellings in o.case.expected["victims"]
            for s in spellings
        }
        extra = [v for v in o.roles["victims"] if v.replace("’", "'").casefold() not in expected]
        assert extra == [], (o.case.record_id, o.case.record.headline, extra)


def test_agreement_does_not_fall_below_what_was_measured():
    figures = hand_reviewed.figures(list(outcomes().values()))

    def agreed(label):
        return int(figures[label]["agree (type and victims)"].split("/")[0])

    assert agreed("development") >= 46  # of 50
    assert agreed("held out") >= 21  # of 27
