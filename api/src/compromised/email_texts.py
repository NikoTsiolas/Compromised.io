"""The words of every alert, digest and team email (docs/api-email-and-teams.md has them in
full). Each email has a plain text part and an HTML part with the same words.

Rules: no images or remote content of any kind, no tracking; every link is to SITE_URL; feed text
(a headline) is escaped in HTML and has its line breaks removed in a subject; nothing says the
reader was compromised or exposed.

Choice made 2026-12-02: no organisation logos, even hotlinked from our own site. A logo loaded
when the email is opened tells the server it was opened, which is what a tracking pixel does,
and many mail apps block remote images anyway.
"""

import html
import re
from dataclasses import dataclass
from datetime import datetime

from compromised.verdicts import LABELS, ORDER

DIGEST_LIMIT = 25
_LINE_BREAKS = re.compile(r"[\r\n\t  ]+")


@dataclass(frozen=True)
class Email:
    subject: str
    text: str
    html: str


@dataclass(frozen=True)
class Incident:
    id: int
    headline: str
    level: str | None
    names: list[str]  # the reader's services (or the team's tools) it names


def one_line(text: str, limit: int = 200) -> str:
    flat = _LINE_BREAKS.sub(" ", text).strip()
    return flat if len(flat) <= limit else flat[: limit - 1].rstrip() + "…"


def event_url(site: str, event_id: int) -> str:
    return f"{site}/events/{event_id}"


def _page(title: str, blocks: list[str]) -> str:
    body = "\n".join(blocks)
    return (
        '<!doctype html>\n<html lang="en"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width">'
        f"<title>{html.escape(title)}</title></head>"
        '<body style="margin:0;padding:24px;font-family:system-ui,-apple-system,'
        "'Segoe UI',Roboto,sans-serif;font-size:16px;line-height:1.5;color:#111;"
        'background:#fff;max-width:600px">\n'
        f"{body}\n</body></html>"
    )


def _p(text: str) -> str:
    return f"<p>{html.escape(text)}</p>"


def _a(url: str, text: str) -> str:
    return f'<a href="{html.escape(url, quote=True)}">{html.escape(text)}</a>'


def _footer_html(lines: list[tuple[str, str | None, str | None]]) -> str:
    """Footer lines as (sentence, link url, link text)."""
    out = []
    for sentence, url, text in lines:
        if url:
            out.append(f"{html.escape(sentence)} {_a(url, text)}")
        else:
            out.append(html.escape(sentence))
    return '<p style="font-size:14px;color:#444">' + "<br>".join(out) + "</p>"


# --- one reader ---------------------------------------------------------------------------------


def alert(
    site: str,
    incident: Incident,
    *,
    reason: str | None,
    ai_assisted: bool,
    unsubscribe_url: str,
) -> Email:
    label = LABELS[incident.level]
    first = one_line(incident.names[0], 100)
    others = len(incident.names) - 1
    if others:
        who = f"{first} and {others} other service{'s' if others > 1 else ''} on your list are"
        subject_who = f"{first} and {others} more"
    else:
        who = f"{first}, a service on your list, is"
        subject_who = first
    subject = one_line(f"{label}: {subject_who} named in a security incident", 150)
    lead = f"{label}: {who} named in a security incident."
    headline = one_line(incident.headline, 300)
    url = event_url(site, incident.id)
    why = [f'Why "{label}": {one_line(reason, 500)}'] if reason else []
    ai = ["(This verdict was assessed with AI.)"] if ai_assisted else []
    note = (
        "This does not mean your own account was affected. The incident page says what is"
        " known, how sure we are, and what you can do:"
    )
    footer = [
        ("You get this because you turned on alerts for your Compromised account.", None, None),
        ("Change your emails:", f"{site}/account/email", "Email settings"),
        ("Stop alerts:", unsubscribe_url, "Unsubscribe from alerts"),
    ]
    text = "\n\n".join(
        [
            lead,
            headline,
            *(["\n".join(why + ai)] if why or ai else []),
            f"{note}\n{url}",
            (
                "You get this because you turned on alerts for your Compromised account.\n"
                f"Change your emails: {site}/account/email\n"
                f"Stop alerts: {unsubscribe_url}"
            ),
        ]
    )
    blocks = [
        f'<h1 style="font-size:20px">{html.escape(lead)}</h1>',
        f"<p><strong>{html.escape(headline)}</strong></p>",
        *([_p(" ".join(why + ai))] if why or ai else []),
        f"<p>{html.escape(note)}<br>{_a(url, 'Read about this incident on Compromised')}</p>",
        _footer_html(footer),
    ]
    return Email(subject, text, _page(subject, blocks))


def _sections(site: str, incidents: list[Incident]) -> tuple[str, str, int]:
    """The digest's list, by verdict: (text, html, how many were left out)."""
    shown = incidents[:DIGEST_LIMIT]
    text_parts, html_parts = [], []
    for level in ORDER:
        group = [i for i in shown if i.level == level]
        if not group:
            continue
        lines, items = [LABELS[level]], []
        for i in group:
            names = ", ".join(one_line(n, 100) for n in i.names)
            headline = one_line(i.headline, 300)
            lines.append(f"- {headline} ({names})\n  {event_url(site, i.id)}")
            items.append(f"<li>{_a(event_url(site, i.id), headline)} ({html.escape(names)})</li>")
        text_parts.append("\n".join(lines))
        html_parts.append(
            f'<h2 style="font-size:17px">{html.escape(LABELS[level])}</h2><ul>{"".join(items)}</ul>'
        )
    return "\n\n".join(text_parts), "\n".join(html_parts), len(incidents) - len(shown)


def _count(n: int) -> str:
    return f"{n} incident{'s' if n != 1 else ''}"


def digest(site: str, incidents: list[Incident], *, unsubscribe_url: str) -> Email:
    n = len(incidents)
    subject = f"Your week on Compromised: {_count(n)} involving your services"
    lead = f"This week, {_count(n)} named services on your list."
    listed_text, listed_html, more = _sections(site, incidents)
    more_text = f"\n\nAnd {more} more on your page: {site}/my-services" if more else ""
    more_html = (
        f"<p>And {more} more on {_a(f'{site}/my-services', 'your page')}.</p>" if more else ""
    )
    note = (
        "None of this means your own accounts were affected. Each page says what is known and"
        " what you can do."
    )
    text = (
        f"{lead}\n\n{listed_text}{more_text}\n\n{note}\n\n"
        "You get this weekly email because you turned it on for your Compromised account.\n"
        f"Change your emails: {site}/account/email\n"
        f"Stop the weekly email: {unsubscribe_url}"
    )
    footer = [
        ("You get this weekly email because you turned it on for your Compromised account.",)
        + (None, None),
        ("Change your emails:", f"{site}/account/email", "Email settings"),
        ("Stop the weekly email:", unsubscribe_url, "Unsubscribe from the weekly email"),
    ]
    blocks = [
        f'<h1 style="font-size:20px">{html.escape(lead)}</h1>',
        listed_html,
        more_html,
        _p(note),
        _footer_html(footer),
    ]
    return Email(subject, text, _page(subject, blocks))


# --- teams --------------------------------------------------------------------------------------


def team_invitation(site: str, team: str, *, confirm_url: str, never_url: str) -> Email:
    subject = f"Confirm weekly security emails for {team}"
    p1 = (
        f"Someone at {team} asked Compromised to send this address a weekly email about"
        f" security incidents involving the tools {team} uses."
    )
    p2 = "Nothing will be sent unless you confirm:"
    p3 = "If you don't want this, ignore this email. We won't email you again about it."
    p4 = (
        f"If you don't know {team} or never want these invitations, use this link and we will"
        " never send you another one:"
    )
    p5 = "Compromised tells people when a service they use was hit by a security incident."
    text = f"{p1}\n\n{p2}\n{confirm_url}\n\n{p3}\n\n{p4}\n{never_url}\n\n{p5}"
    blocks = [
        _p(p1),
        f"<p>{html.escape(p2)}<br>{_a(confirm_url, 'Confirm weekly emails')}</p>",
        _p(p3),
        f"<p>{html.escape(p4)}<br>{_a(never_url, 'Never send me team invitations')}</p>",
        f'<p style="font-size:14px;color:#444">{html.escape(p5)} {_a(site, "Compromised")}</p>',
    ]
    return Email(subject, text, _page(subject, blocks))


def team_digest(site: str, team: str, incidents: list[Incident], *, unsubscribe_url: str) -> Email:
    n = len(incidents)
    subject = f"{team}: {_count(n)} involving your tools this week"
    lead = f"This week, {_count(n)} named tools {team} uses."
    listed_text, listed_html, more = _sections(site, incidents)
    more_text = f"\n\nAnd {more} more." if more else ""
    note = (
        "None of this means your company was affected. Each page says what is known and what"
        " you can do."
    )
    why = f"You get this because you confirmed weekly emails for {team}."
    text = (
        f"{lead}\n\n{listed_text}{more_text}\n\n{note}\n\n{why}\n"
        f"Stop these emails: {unsubscribe_url}"
    )
    blocks = [
        f'<h1 style="font-size:20px">{html.escape(lead)}</h1>',
        listed_html,
        _p(f"And {more} more.") if more else "",
        _p(note),
        _footer_html([(why, None, None), ("Stop these emails:", unsubscribe_url, "Unsubscribe")]),
    ]
    return Email(subject, text, _page(subject, blocks))


def week_of(at: datetime) -> str:
    year, week, _ = at.isocalendar()
    return f"{year}-W{week:02d}"
