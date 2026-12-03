"""Signed values for links in emails (docs/api-email-and-teams.md): unsubscribe links and the
"never email me" link. HMAC-SHA-256 with LINK_SIGNING_KEY, from Python's standard library.

A token is ``<payload, base64url>.<mac, base64url>``. Payloads name what the link may do and
nothing about the reader beyond an opaque id:

- ``u:alerts:<mail_key>`` and ``u:digest:<mail_key>``: stop one reader's alerts or digest
  (``account_email.mail_key``, a random UUID, never the account id or address).
- ``u:team:<recipient_id>``: stop one colleague's team weekly email.
- ``n:<address hash>``: never invite this address to a team again.

Links never expire: an unsubscribe link must keep working in an old email. Changing the key
invalidates every link already sent, so it is set once.
"""

import base64
import hashlib
import hmac

_LABEL = b"compromised-link-v1|"


def _b64(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def _unb64(text: str) -> bytes:
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


def _mac(key: str, payload: str) -> bytes:
    return hmac.new(key.encode(), _LABEL + payload.encode(), hashlib.sha256).digest()


def sign(key: str, payload: str) -> str:
    return f"{_b64(payload.encode())}.{_b64(_mac(key, payload))}"


def verify(key: str, token: object) -> str | None:
    """The payload of a token this key signed, or None for anything else."""
    if not isinstance(token, str) or len(token) > 400 or token.count(".") != 1:
        return None
    body, mac = token.split(".")
    try:
        payload = _unb64(body).decode()
        sent = _unb64(mac)
    except (ValueError, UnicodeDecodeError):
        return None
    if not hmac.compare_digest(sent, _mac(key, payload)):
        return None
    return payload


def address_hash(key: str, email: str) -> str:
    """A keyed hash of a normalised address, so a stored block cannot be reversed by hashing a
    list of addresses without the key."""
    return hmac.new(key.encode(), b"address|" + email.encode(), hashlib.sha256).hexdigest()
