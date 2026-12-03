"""The reactions a signed-in reader can give an incident: a fixed set, defined only here
(docs/api-incident-substance.md, section 6). Change the list here; nothing else needs to change.
Counts are public; who reacted is not.

The set (2026-12-02): thumbs up "Useful" and thumbs down "Not useful", agreed with Niko; Thanks,
Surprised, Angry and Done were the coordinating session's pick, changeable.
"""

REACTIONS: dict[str, tuple[str, str]] = {
    "useful": ("\N{THUMBS UP SIGN}", "Useful"),
    "not_useful": ("\N{THUMBS DOWN SIGN}", "Not useful"),
    "thanks": ("\N{PERSON WITH FOLDED HANDS}", "Thanks"),
    "surprised": ("\N{FACE WITH OPEN MOUTH}", "Surprised"),
    "angry": ("\N{ANGRY FACE}", "Angry"),
    "done": ("\N{WHITE HEAVY CHECK MARK}", "Done"),
}


def counts(stored: dict[str, int]) -> dict[str, int]:
    """Every kind, in display order, with its count (0 when none)."""
    return {kind: stored.get(kind, 0) for kind in REACTIONS}
