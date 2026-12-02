"""The hand-reviewed set (#22): real stored records with their correct event type and roles,
written down by hand (fixtures/real/hand-reviewed.json), and the pipeline's agreement with it.

A record agrees when the pipeline's event type is one of the acceptable types and its victims
are exactly the expected ones (each expected victim found under one of its spellings, and no
other victim). Reporters, products and vendors are scored separately, the same way.

    uv run --directory api python -m tests.hand_reviewed     prints the figures and every
                                                             disagreement
"""

import json
import re
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path

from compromised.records import SourceRecord

FIXTURE = Path(__file__).parent / "fixtures" / "real" / "hand-reviewed.json"
ROLES = ("victims", "products", "vendors", "reporters")


@dataclass(frozen=True)
class Case:
    record_id: int
    held_out: bool
    record: SourceRecord
    expected: dict
    note: str


def load() -> list[Case]:
    doc = json.loads(FIXTURE.read_text("utf-8"))
    cases = []
    for item in doc["records"]:
        r = item["record"]
        record = SourceRecord(
            source_id=r["source_id"],
            guid=r["guid"],
            canonical_url=r["canonical_url"],
            original_url=r["original_url"],
            headline=r["headline"],
            excerpt=r["excerpt"],
            published_at=datetime.fromisoformat(r["published_at"]),
            fetched_at=datetime.fromisoformat(r["fetched_at"]),
            metadata=r["metadata"],
            cves=tuple(r["cves"]),
        )
        cases.append(
            Case(item["record_id"], item["held_out"], record, item["expected"], item["note"])
        )
    return cases


def _norm(name: str) -> str:
    name = name.replace("’", "'").casefold().strip()
    name = re.sub(r"^the ", "", name)
    return " ".join(name.split())


def roles_match(expected: list[list[str]], produced: list[str]) -> bool:
    """Each expected entity found under one of its spellings, and nothing else produced."""
    left = [_norm(p) for p in produced]
    for spellings in expected:
        hit = next((p for p in left if p in {_norm(s) for s in spellings}), None)
        if hit is None:
            return False
        left.remove(hit)
    return not left


@dataclass(frozen=True)
class Outcome:
    case: Case
    event_type: str
    roles: dict[str, list[str]]

    @property
    def type_ok(self) -> bool:
        return self.event_type in self.case.expected["event_type"]

    def role_ok(self, role: str) -> bool:
        return roles_match(self.case.expected[role], self.roles.get(role, []))

    @property
    def agrees(self) -> bool:
        return self.type_ok and self.role_ok("victims")


def run(predict) -> list[Outcome]:
    """``predict(record) -> (event_type, {"victims": [...], "products": [...], ...})``."""
    return [Outcome(c, *predict(c.record)) for c in load()]


def figures(outcomes: list[Outcome]) -> dict:
    def share(rows, test):
        return f"{sum(map(test, rows))}/{len(rows)}"

    out = {}
    for label, rows in (
        ("all", outcomes),
        ("development", [o for o in outcomes if not o.case.held_out]),
        ("held out", [o for o in outcomes if o.case.held_out]),
    ):
        out[label] = {
            "agree (type and victims)": share(rows, lambda o: o.agrees),
            "type": share(rows, lambda o: o.type_ok),
            **{role: share(rows, lambda o, role=role: o.role_ok(role)) for role in ROLES},
        }
    return out


def report(outcomes: list[Outcome], *, development_only: bool = False) -> str:
    """Figures and disagreements. ``development_only`` hides the held-out records entirely, for
    use while rules are being written."""
    if development_only:
        outcomes = [o for o in outcomes if not o.case.held_out]
    lines = []
    for label, row in figures(outcomes).items():
        lines.append(f"{label}: " + ", ".join(f"{k} {v}" for k, v in row.items()))
    lines.append("")
    lines.append("Disagreements (type or victims):")
    for o in outcomes:
        if o.agrees:
            continue
        tag = " [held out]" if o.case.held_out else ""
        lines.append(
            f"- {o.case.record_id}{tag} {o.case.record.headline!r}: got {o.event_type}"
            f" {o.roles.get('victims', [])}, expected {o.case.expected['event_type']}"
            f" {o.case.expected['victims']}"
        )
    return "\n".join(lines)


def pipeline_predict(record: SourceRecord):
    from compromised.pipeline import roles

    found = roles.for_record(record)
    return found.event_type, {role: [r.name for r in getattr(found, role)] for role in ROLES}


if __name__ == "__main__":
    import sys

    print(report(run(pipeline_predict), development_only="--development" in sys.argv))
