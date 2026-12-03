"""Text the API shows that comes from a source's excerpt, tidied for reading
(2026-12-03 audit): a feed excerpt often stops mid-sentence ("has proactively…", '"I…') and some
end with the publisher's call to action ("Read our analysis and containment guide."). Shown as a
summary, it ends at the last whole sentence and carries no call to action. The stored record is
never changed.
"""

import re

_SENTENCES = re.compile(r"(?<=[.!?])\s+")
CALL_TO_ACTION = re.compile(
    r"(?i)^(?:read (?:our|the|more)|learn (?:more|how)|click here|find out|download (?:our|the)"
    r"|subscribe|sign up|register|watch (?:our|the)|join (?:us|our)|get (?:our|the) (?:report|guide)"
    r"|see (?:our|the full))\b"
)
_CUT = re.compile(r"(?:…|\.\.\.)\s*[\"'”’)]*\s*$")


def tidy_excerpt(text: str) -> str:
    """The excerpt cut at its last whole sentence, without calls to action."""
    text = " ".join((text or "").split())
    if not text:
        return ""
    parts = _SENTENCES.split(text)
    if _CUT.search(parts[-1]) or not re.search(r"[.!?][\"'”’)]*$", parts[-1]):
        parts = parts[:-1] if len(parts) > 1 else ([] if _CUT.search(parts[-1]) else parts)
    kept = [p for p in parts if not CALL_TO_ACTION.match(p)]
    return " ".join(kept)
