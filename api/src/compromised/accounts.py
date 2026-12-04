"""Accounts without passwords (#24): sign-in links, sessions, My services, the curated feed,
export and deletion. The HTTP routes are in ``compromised.account_api``; the flow, the threats
it answers and every number below are recorded in docs/wiki/stack-and-hosting.md ("Accounts as
built") and docs/wiki/accounts-and-privacy.md.

Primitives, all from Python's standard library (no new dependency, nothing home-made):
- ``secrets.token_urlsafe(32)``: 256 random bits for every link, session and binding token.
- ``hashlib.sha256``: tokens are stored only as their SHA-256. A token is 256 random bits, so a
  plain hash is enough (there is nothing to guess, so no salt or slow hash is needed), and a
  stolen table cannot sign anyone in.
- ``hmac.compare_digest``: every comparison of a secret value with a stored one.
- ``hmac`` (HMAC-SHA-256): the request-forgery token is derived from the session token, so it
  needs no storage and dies with the session, and the session token cannot be recovered from it.

Every time comes from the caller's clock (the API's, which tests move), never the database's.
"""

import base64
import hashlib
import hmac
import re
import secrets
import unicodedata
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta

import psycopg
from psycopg.rows import dict_row

from compromised import catalog, comments, matching, storage
from compromised.mail import Message
from compromised.records import EventPage
from compromised.storage import search as search_storage

LINK_LIFETIME = timedelta(minutes=15)
# At most this many links per address in each window; further requests get the same answer and
# no email, so the limit says nothing about whether the address has an account.
LINKS_PER_ADDRESS = ((timedelta(minutes=15), 3), (timedelta(hours=24), 10))
# Wrong addresses typed when a link is opened in another browser before the link is used up.
MAX_CONFIRMATIONS = 5
# Used and expired links are deleted this long after they expire. They are kept that long only
# so the per-address daily limit can count them.
LINK_RECORD_KEPT = timedelta(hours=24)
# A session ends 30 days after it was last used, and 180 days after sign-in whatever happens.
SESSION_IDLE = timedelta(days=30)
SESSION_MAX = timedelta(days=180)
# Export and deletion need a session signed in this recently.
FRESH_FOR = timedelta(minutes=10)
# Last use is written at most this often per session.
TOUCH_EVERY = timedelta(minutes=5)
MAX_SERVICES = 100
MAX_SERVICE_NAME = 100
MAX_IMPORT = 50
MAX_TOKEN_LENGTH = 100

SUBJECT = "Your sign-in link for Compromised"


class InvalidEmail(ValueError):
    pass


class LinkInvalid(Exception):
    """Unknown, tampered, used or expired: all answered the same."""


class ConfirmEmail(Exception):
    """The link was opened in a browser that did not ask for it: the reader must type the
    address it was sent to."""


class TooManyServices(Exception):
    pass


# --- addresses ----------------------------------------------------------------------------------

_LABEL = re.compile(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?")
_LOCAL_FORBIDDEN = set('<>()[]\\,;:"@')


def normalise_email(raw: object) -> str:
    """The address as stored and compared: surrounding space removed, Unicode in composed form
    (NFC), lower case, and the domain in its ASCII (punycode) form. Nothing else is rewritten:
    dots and "+tags" are kept, because only some providers ignore them, so two spellings that
    are one mailbox at Gmail are two accounts here. Display names ("Name <a@b>"), quoted local
    parts, IP-address domains, single-label domains and anything with spaces or control
    characters are refused."""
    if not isinstance(raw, str) or len(raw) > 320:
        raise InvalidEmail
    text = unicodedata.normalize("NFC", raw.strip())
    if any(c.isspace() or unicodedata.category(c).startswith("C") for c in text):
        raise InvalidEmail
    if text.count("@") != 1:
        raise InvalidEmail
    local, domain = text.split("@")
    if not local or len(local) > 64 or _LOCAL_FORBIDDEN & set(local):
        raise InvalidEmail
    if local.startswith(".") or local.endswith(".") or ".." in local:
        raise InvalidEmail
    try:
        ascii_domain = domain.encode("idna").decode("ascii").lower()
    except UnicodeError:
        raise InvalidEmail from None
    labels = ascii_domain.split(".")
    if len(labels) < 2 or not all(_LABEL.fullmatch(label) for label in labels):
        raise InvalidEmail
    if labels[-1].isdigit():
        raise InvalidEmail
    address = f"{local.lower()}@{ascii_domain}"
    if len(address) > 254:
        raise InvalidEmail
    return address


# --- tokens -------------------------------------------------------------------------------------


def new_token() -> str:
    return secrets.token_urlsafe(32)


def digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def csrf_token(session_token: str) -> str:
    mac = hmac.new(session_token.encode(), b"compromised csrf v1", hashlib.sha256).digest()
    return base64.urlsafe_b64encode(mac).decode().rstrip("=")


def csrf_matches(session_token: str, sent: str | None) -> bool:
    return bool(sent) and hmac.compare_digest(csrf_token(session_token).encode(), sent.encode())


# --- sign-in links ------------------------------------------------------------------------------


def request_link(conn: psycopg.Connection, email: str, binding: str, now: datetime) -> str | None:
    """A new link for the normalised ``email``, bound to the browser holding ``binding``; its
    token, or None when the address has had its share of links. Never looks at accounts, so the
    work done is the same whether or not the address has one."""
    purge(conn, now)
    # One request at a time per address, so two at once cannot both pass the count.
    conn.execute("select pg_advisory_xact_lock(hashtextextended(%s, 24))", (email,))
    for window, most in LINKS_PER_ADDRESS:
        (count,) = conn.execute(
            "select count(*) from sign_in_links where email = %s and created_at > %s",
            (email, now - window),
        ).fetchone()
        if count >= most:
            return None
    token = new_token()
    conn.execute(
        "insert into sign_in_links (token_hash, email, binding_hash, created_at, expires_at)"
        " values (%s, %s, %s, %s, %s)",
        (digest(token), email, digest(binding), now, now + LINK_LIFETIME),
    )
    return token


def sign_in_message(site_url: str, email: str, token: str) -> Message:
    link = f"{site_url}/sign-in/link#token={token}"
    minutes = int(LINK_LIFETIME.total_seconds() // 60)
    text = (
        "Here is your link to sign in to Compromised:\n"
        "\n"
        f"{link}\n"
        "\n"
        f"It works once and stops working in {minutes} minutes.\n"
        "\n"
        "If you did not ask to sign in, you can ignore this email. Nobody can sign in without"
        " this link, and no account is made unless it is used.\n"
        "\n"
        "Compromised\n"
    )
    return Message(to=email, subject=SUBJECT, text=text, idempotency_key=new_token())


@dataclass(frozen=True)
class Opened:
    session_token: str
    new_account: bool


def open_link(
    conn: psycopg.Connection,
    token: str,
    *,
    binding: str | None,
    email: str | None,
    replaces: str | None,
    now: datetime,
) -> Opened:
    """Use a link: sign in, creating the account on first use. ``replaces`` is the session
    token the browser already holds, which is ended (a session is never carried across a
    sign-in). Raises LinkInvalid or ConfirmEmail; a wrong address is counted and committed
    before ConfirmEmail is raised."""
    if not token or len(token) > MAX_TOKEN_LENGTH:
        raise LinkInvalid
    row = conn.execute(
        "select email, binding_hash, expires_at, used_at from sign_in_links"
        " where token_hash = %s for update",
        (digest(token),),
    ).fetchone()
    if row is None or row[3] is not None or row[2] <= now:
        raise LinkInvalid
    address, binding_hash = row[0], row[1]
    same_browser = bool(binding) and hmac.compare_digest(
        digest(binding).encode(), binding_hash.encode()
    )
    if not same_browser:
        if email is None:
            raise ConfirmEmail
        try:
            typed = normalise_email(email)
        except InvalidEmail:
            typed = ""
        if not hmac.compare_digest(typed.encode(), address.encode()):
            conn.execute(
                "update sign_in_links set failed_confirmations = failed_confirmations + 1,"
                " used_at = case when failed_confirmations + 1 >= %s then %s end"
                " where token_hash = %s",
                (MAX_CONFIRMATIONS, now, digest(token)),
            )
            conn.commit()
            raise ConfirmEmail
    # This link and every other one still outstanding for the address are used up.
    conn.execute(
        "update sign_in_links set used_at = %s where email = %s and used_at is null",
        (now, address),
    )
    created = conn.execute(
        "insert into accounts (email, created_at) values (%s, %s)"
        " on conflict (email) do nothing returning id",
        (address, now),
    ).fetchone()
    if created:
        account_id = created[0]
    else:
        (account_id,) = conn.execute(
            "select id from accounts where email = %s", (address,)
        ).fetchone()
    if replaces:
        conn.execute("delete from sessions where token_hash = %s", (digest(replaces),))
    return Opened(session_token=_new_session(conn, account_id, now), new_account=bool(created))


def purge(conn: psycopg.Connection, now: datetime) -> None:
    """Delete link records past keeping and sessions past their end."""
    conn.execute("delete from sign_in_links where expires_at < %s", (now - LINK_RECORD_KEPT,))
    conn.execute(
        "delete from sessions where expires_at <= %s or created_at <= %s",
        (now, now - SESSION_MAX),
    )


# --- sessions -----------------------------------------------------------------------------------


@dataclass(frozen=True)
class Session:
    id: uuid.UUID
    account_id: int
    email: str
    account_created_at: datetime
    created_at: datetime
    token: str

    def fresh(self, now: datetime) -> bool:
        return now - self.created_at <= FRESH_FOR


def _new_session(conn: psycopg.Connection, account_id: int, now: datetime) -> str:
    token = new_token()
    conn.execute(
        "insert into sessions (account_id, token_hash, created_at, last_seen_at, expires_at)"
        " values (%s, %s, %s, %s, %s)",
        (account_id, digest(token), now, now, now + SESSION_IDLE),
    )
    return token


def session_for(conn: psycopg.Connection, token: str | None, now: datetime) -> Session | None:
    """The live session ``token`` belongs to, its last use recorded; None for anything else."""
    if not token or len(token) > MAX_TOKEN_LENGTH:
        return None
    row = conn.execute(
        "select s.id, s.account_id, a.email, a.created_at, s.created_at, s.last_seen_at"
        " from sessions s join accounts a on a.id = s.account_id"
        " where s.token_hash = %s and s.expires_at > %s and s.created_at > %s",
        (digest(token), now, now - SESSION_MAX),
    ).fetchone()
    if row is None:
        return None
    if now - row[5] >= TOUCH_EVERY:
        conn.execute(
            "update sessions set last_seen_at = %s, expires_at = least(%s, created_at + %s)"
            " where id = %s",
            (now, now + SESSION_IDLE, SESSION_MAX, row[0]),
        )
    return Session(
        id=row[0],
        account_id=row[1],
        email=row[2],
        account_created_at=row[3],
        created_at=row[4],
        token=token,
    )


def list_sessions(conn: psycopg.Connection, account_id: int, now: datetime) -> list[dict]:
    with conn.cursor(row_factory=dict_row) as cur:
        return cur.execute(
            "select id, created_at, last_seen_at, expires_at from sessions"
            " where account_id = %s and expires_at > %s order by created_at desc, id",
            (account_id, now),
        ).fetchall()


def end_session(conn: psycopg.Connection, account_id: int, session_id: uuid.UUID) -> bool:
    """End one of the account's own sessions. False when it has no such session."""
    deleted = conn.execute(
        "delete from sessions where id = %s and account_id = %s returning id",
        (session_id, account_id),
    ).fetchone()
    return deleted is not None


# --- My services --------------------------------------------------------------------------------


@dataclass(frozen=True)
class Service:
    id: uuid.UUID
    key: str | None  # catalog key, or None for a name the catalog does not know
    name: str
    logo_key: str | None

    @property
    def interest(self) -> matching.Interest:
        return (
            matching.interest_in(key=self.key) if self.key else matching.interest_in(name=self.name)
        )


def _service(row) -> Service:
    service_id, key, name = row
    if key is None:
        return Service(id=service_id, key=None, name=name, logo_key=None)
    entry = catalog.load().by_key(key)
    return Service(
        id=service_id,
        key=key,
        name=entry.name if entry else key,
        logo_key=entry.logo if entry else None,
    )


def list_services(conn: psycopg.Connection, account_id: int) -> list[Service]:
    rows = conn.execute(
        "select id, catalog_key, name from account_services where account_id = %s"
        " order by added_order",
        (account_id,),
    ).fetchall()
    return [_service(r) for r in rows]


def resolve_service(*, key: str | None = None, name: str | None = None) -> tuple[str | None, str]:
    """(catalog key or None, tidy name) for a service given by catalog key or by name. A key the
    catalog does not know raises KeyError. A name the catalog knows becomes that entry, as in
    the lookup ("windows 11" is Windows); any other name is kept as typed, tidied. An empty name
    raises ValueError."""
    known = catalog.load()
    if key is not None:
        entry = known.by_key(key)
        if entry is None:
            raise KeyError(key)
        return entry.key, entry.name
    tidy = search_storage.clean_query(name or "")
    if not tidy:
        raise ValueError("empty name")
    entry = known.resolve(tidy)
    return (entry.key, entry.name) if entry else (None, tidy)


def add_services(
    conn: psycopg.Connection,
    account_id: int,
    wanted: list[tuple[str | None, str]],
    now: datetime,
    *,
    all_or_nothing: bool,
) -> tuple[list[Service], int]:
    """Add resolved services (from ``resolve_service``) the account does not have yet. Returns
    every one asked for (new or already there), in order, and how many were left out because
    the account was full. With ``all_or_nothing`` a request that does not fit raises
    TooManyServices instead."""
    # One change at a time per account, so the count below holds.
    conn.execute("select 1 from accounts where id = %s for update", (account_id,))
    (count,) = conn.execute(
        "select count(*) from account_services where account_id = %s", (account_id,)
    ).fetchone()
    out: list[Service] = []
    skipped = 0
    for key, name in wanted:
        existing = _find_service(conn, account_id, key, name)
        if existing:
            out.append(existing)
            continue
        if count >= MAX_SERVICES:
            if all_or_nothing:
                raise TooManyServices
            skipped += 1
            continue
        row = conn.execute(
            "insert into account_services (account_id, catalog_key, name, created_at)"
            " values (%s, %s, %s, %s) returning id, catalog_key, name",
            (account_id, key, None if key else name, now),
        ).fetchone()
        count += 1
        out.append(_service(row))
    return out, skipped


def _find_service(conn, account_id: int, key: str | None, name: str) -> Service | None:
    if key:
        row = conn.execute(
            "select id, catalog_key, name from account_services"
            " where account_id = %s and catalog_key = %s",
            (account_id, key),
        ).fetchone()
    else:
        row = conn.execute(
            "select id, catalog_key, name from account_services"
            " where account_id = %s and lower(name) = lower(%s)",
            (account_id, name),
        ).fetchone()
    return _service(row) if row else None


def remove_service(conn: psycopg.Connection, account_id: int, service_id: uuid.UUID) -> bool:
    deleted = conn.execute(
        "delete from account_services where id = %s and account_id = %s returning id",
        (service_id, account_id),
    ).fetchone()
    return deleted is not None


# --- the curated feed ---------------------------------------------------------------------------


def curated_feed(
    conn: psycopg.Connection, account_id: int, *, limit: int, cursor: str | None
) -> EventPage:
    """Incidents involving any of the account's services (compromised.matching, the lookup's
    rule), newest first, paginated like the main list."""
    return feed_for(conn, list_services(conn, account_id), limit=limit, cursor=cursor)


def highest_levels(conn: psycopg.Connection, services) -> dict:
    """For each service (by id), the most urgent verdict among the incidents that involve it
    (the feed's own rule), or None: what its tile shows (2026-12-02 audit, desktop #12)."""
    from compromised import verdicts

    out = {}
    for service in services:
        if not service.interest:
            out[service.id] = None
            continue
        involves, params = matching.condition(service.interest)
        rows = conn.execute(
            f"select distinct v.level from events join event_verdicts v on v.event_id = events.id"
            f" where {involves}",
            params,
        ).fetchall()
        levels = [r[0] for r in rows if r[0] in verdicts.RANK]
        out[service.id] = max(levels, key=verdicts.RANK.get) if levels else None
    return out


def feed_for(conn: psycopg.Connection, services, *, limit: int, cursor: str | None) -> EventPage:
    """Incidents involving any of ``services`` (anything with an ``interest``), newest first.
    The signed-out "for you" feed lists through this too, with services it never stores."""
    interest = matching.Interest()
    for service in services:
        interest = interest | service.interest
    if not interest:
        if cursor is not None:
            storage.decode_cursor(cursor)  # a bad cursor is refused even with nothing to list
        return EventPage(events=[], next_cursor=None)
    involves, params = matching.condition(interest)
    return storage.list_events_where(conn, involves, params, limit=limit, cursor=cursor)


# --- display name -------------------------------------------------------------------------------

MAX_DISPLAY_NAME = 40
_DISPLAY_NAME = re.compile(r"^[\w .'-]{1,40}$")
_NOT_A_NAME = re.compile(r"@|https?:|www\.|\.[a-z]{2,}(?:/|$)|\d{6,}", re.IGNORECASE)


class InvalidDisplayName(ValueError):
    pass


def normalise_display_name(raw: object) -> str | None:
    """A display name for share links: 1 to 40 characters of letters, digits, spaces and .'-,
    trimmed, NFC, no email address, link or long number. None (or empty) removes it."""
    if raw is None:
        return None
    if not isinstance(raw, str):
        raise InvalidDisplayName
    name = " ".join(unicodedata.normalize("NFC", raw).split())
    if not name:
        return None
    if not _DISPLAY_NAME.match(name) or _NOT_A_NAME.search(name) or "_" in name:
        raise InvalidDisplayName
    return name


# --- export and deletion ------------------------------------------------------------------------


def export(conn: psycopg.Connection, session: Session, now: datetime) -> dict:
    return {
        "exported_at": now,
        "account": {"email": session.email, "created_at": session.account_created_at},
        "services": [
            {"id": s.id, "key": s.key, "name": s.name}
            for s in list_services(conn, session.account_id)
        ],
        "sessions": list_sessions(conn, session.account_id, now),
        "display_name": storage.display_name(conn, session.account_id),
        "reactions": storage.account_reactions(conn, session.account_id),
        "steps_done": storage.account_progress_rows(conn, session.account_id),
        "shares": storage.account_shares(conn, session.account_id),
        "comments": comments.export(conn, session.account_id),
        **_email_and_teams(conn, session.account_id),
    }


def _email_and_teams(conn: psycopg.Connection, account_id: int) -> dict:
    """Email preferences, alerts sent and teams (docs/api-email-and-teams.md, section 5)."""
    from compromised import alerts, teams

    return {"email": alerts.export(conn, account_id), "teams": teams.export(conn, account_id)}


def delete_account(conn: psycopg.Connection, session: Session) -> None:
    """Remove the account: its address, display name, services, sessions, reactions, ticked
    steps, share links, comments and the reports it made, and outstanding sign-in links (all
    but the links go with the account row), its email preferences and alerts, and its team memberships (a team it owned alone
    passes to the member who joined earliest, or is deleted with no member left:
    teams.before_account_deleted).
    """
    from compromised import teams

    with conn.transaction():
        teams.before_account_deleted(conn, session.account_id, session.email)
        conn.execute("delete from sign_in_links where email = %s", (session.email,))
        conn.execute("delete from accounts where id = %s", (session.account_id,))
