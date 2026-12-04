"""Review comments from Niko's own machine (docs/api-comments.md, section 6).

    pnpm comments:review                      list the comments waiting, oldest first
    pnpm comments:review approve 12 13        make them public
    pnpm comments:review reject 14            never shown
    pnpm comments:review remove 9             take down a public comment

Why a command and not a page (2026-12-03): Niko is the only moderator. A command run against the
database needs the database's own credentials, which only he holds, so there is no moderation
route on the API to guard, guess or attack, and nothing to build for signing a moderator in. The
cost is that he reviews from a terminal; a page can come later behind its own sign-in if wanted.

Comment text is untrusted: it is printed with every control character escaped, so a comment can
never move the cursor, clear the screen or change the terminal's title.
"""

import argparse
from datetime import UTC, datetime

import psycopg

from compromised import comments, config
from compromised.comments import MAX_WAITING, NOTICE, decide, held  # noqa: F401 (re-exported)


def printable(text: str) -> str:
    """``text`` with every character that is not ordinary printable text escaped."""
    out = []
    for ch in text:
        if ch == "\n" or (ch.isprintable() and ch not in "\x7f"):
            out.append(ch)
        else:
            code = ord(ch)
            out.append(f"\\x{code:02x}" if code < 0x100 else f"\\u{code:04x}")
    return "".join(out)


def _show(rows: list[dict]) -> None:
    if not rows:
        print("No comments are waiting.")
        return
    for c in rows:
        reported = f", reported by {c['reports']}" if c["reports"] else ""
        print(
            f"#{c['id']} on incident {c['event_id']} ({printable(c['incident'])})"
            f" by {printable(c['name'])}, {c['posted_at']:%Y-%m-%d %H:%M}{reported}"
        )
        for line in printable(c["text"]).split("\n"):
            print(f"    {line}")
        print()
    print(f"{len(rows)} waiting. Approve with: pnpm comments:review approve <id> ...")


def main(argv=None) -> None:
    parser = argparse.ArgumentParser(
        prog="compromised.moderate", description=__doc__.split("\n")[0]
    )
    parser.add_argument("action", nargs="?", choices=["list", *comments.DECISIONS], default="list")
    parser.add_argument("ids", nargs="*", type=int)
    args = parser.parse_args(argv)
    with psycopg.connect(config.load().database_url, autocommit=True) as conn:
        if args.action == "list":
            _show(held(conn))
            return
        if not args.ids:
            parser.error("give the number of at least one comment")
        now = datetime.now(UTC)
        for comment_id in args.ids:
            done = decide(conn, comment_id, args.action, now)
            print(f"#{comment_id}: {'done' if done else 'not changed (wrong number or state)'}")


if __name__ == "__main__":
    main()
