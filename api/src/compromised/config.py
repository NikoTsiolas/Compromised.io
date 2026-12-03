"""Configuration from environment variables. See .env.example at the repository root."""

import os
from dataclasses import dataclass, field
from datetime import UTC, datetime


@dataclass(frozen=True)
class Grouping:
    """Deduplicator thresholds, chosen from the real samples (docs/wiki/stack-and-hosting.md).

    headline_similarity: pg_trgm similarity two headlines about the same organization must reach.
    organization_window_hours: how far apart in publication time those two records may be.
    cve_window_days: how far apart in publication time two records sharing a CVE may be.
    """

    headline_similarity: float = 0.2
    organization_window_hours: float = 72
    cve_window_days: float = 7

    @classmethod
    def from_env(cls) -> "Grouping":
        defaults = cls()
        return cls(
            headline_similarity=float(
                os.environ.get("GROUPING_HEADLINE_SIMILARITY", defaults.headline_similarity)
            ),
            organization_window_hours=float(
                os.environ.get(
                    "GROUPING_ORGANIZATION_WINDOW_HOURS", defaults.organization_window_hours
                )
            ),
            cve_window_days=float(
                os.environ.get("GROUPING_CVE_WINDOW_DAYS", defaults.cve_window_days)
            ),
        )


VERDICT_LEVELS = ("act_now", "worth_checking", "not_enough_known", "no_action")
# Development-only values, refused in production (``load``). Never use them anywhere real.
DEVELOPMENT_LINK_KEY = "development-only-link-signing-key-not-for-production"
DEVELOPMENT_WEBHOOK_KEY = "ZGV2ZWxvcG1lbnQtb25seS1ub3QtZm9yLXByb2R1Y3Q="


@dataclass(frozen=True)
class Settings:
    database_url: str
    web_origins: tuple[str, ...]
    user_agent: str
    environment: str
    anthropic_api_key: str | None  # None: no enrichment, rules only (#8)
    enrichment_daily_cap: int
    grouping: Grouping = field(default_factory=Grouping)
    # Show the images publishers put in their own feeds. "off" removes them from every response.
    publisher_images: bool = True
    # Source ids whose images are never shown, whatever the registry says.
    publisher_images_off_for: frozenset[str] = frozenset()
    # TEST_NOW, honoured only when ENVIRONMENT=test: a fixed "now" for the incident log's
    # places and days and for the fetch time of loaded samples, so the browser suite's dates
    # never drift out of the log's window (#18). None everywhere else.
    test_now: datetime | None = None
    # Rate limiting (#14, compromised.ratelimit): requests per minute per client.
    rate_limit_per_minute: int = 120
    rate_limit_lookup_per_minute: int = 20
    rate_limit_web_per_minute: int = 3000
    # A header the platform's edge proxy sets to the client's address (Railway: X-Real-IP).
    # Read only when set here; never trusted otherwise.
    trusted_proxy_header: str | None = None
    # Shared secret proving a request comes from the web app's server, which may then name the
    # reader it acts for. Empty: no request is treated as the web server's.
    web_server_token: str | None = None
    # Sign-in links per client per hour (#24), on top of the per-address limits in accounts.py.
    rate_limit_sign_in_per_hour: int = 10
    rate_limit_engagement_per_minute: int = 30
    # Serve general guidance from playbooks not yet reviewed (data/playbooks, reviewed = false).
    # Default: yes in development and tests, no in production (SERVE_UNREVIEWED_GUIDANCE).
    serve_unreviewed_guidance: bool = True
    # Email (#24, compromised.mail). "resend" sends through Resend with resend_api_key; "sink"
    # writes each message to a file in mail_sink_dir (development and tests; refused in
    # production). None: no email can be sent, so signing in is off and the site stays readable.
    mail_provider: str | None = None
    resend_api_key: str | None = None
    mail_from: str = "Compromised <sign-in@localhost>"
    mail_sink_dir: str = ".mail-sink"
    # The site's own address, used to build the link in a sign-in email. None: signing in is off.
    site_url: str | None = None
    # Email alerts and teams (docs/api-email-and-teams.md). Verdicts that send an alert (and a
    # team chat post) at once; everything else waits for the weekly email.
    alert_levels: tuple[str, ...] = ("act_now", "worth_checking")
    # Sources whose incidents are never delivered to teams unless another source also reports
    # them. Ransomware.live's data is for personal, non-commercial use only.
    team_excluded_sources: frozenset[str] = frozenset({"ransomware-live"})
    # Signs unsubscribe and "never email me" links and keys the hash of blocked addresses.
    link_signing_key: str = DEVELOPMENT_LINK_KEY
    # Fernet keys for webhook URLs; the first encrypts, all decrypt. Empty: chat channels off.
    webhook_encryption_keys: tuple[str, ...] = (DEVELOPMENT_WEBHOOK_KEY,)

    @property
    def sign_in_available(self) -> bool:
        if not self.site_url or self.mail_provider is None:
            return False
        return self.mail_provider == "sink" or bool(self.resend_api_key)


def load() -> Settings:
    settings = _from_env()
    if settings.environment == "production" and (
        "*" in settings.web_origins or not settings.web_origins
    ):
        raise SystemExit("WEB_ORIGINS must list the site's own origins in production, not '*'")
    if settings.mail_provider not in (None, "sink", "resend"):
        raise SystemExit("MAIL_PROVIDER must be resend, sink or empty")
    if settings.environment == "production" and settings.mail_provider == "sink":
        raise SystemExit(
            "MAIL_PROVIDER=sink writes emails to local files and is for development only;"
            " use resend in production, or leave it empty to keep signing in off"
        )
    bad = [level for level in settings.alert_levels if level not in VERDICT_LEVELS]
    if bad:
        raise SystemExit(f"ALERT_LEVELS must name verdicts from {', '.join(VERDICT_LEVELS)}")
    if settings.environment == "production":
        if settings.mail_provider == "resend" and (
            settings.link_signing_key == DEVELOPMENT_LINK_KEY or len(settings.link_signing_key) < 32
        ):
            raise SystemExit(
                "LINK_SIGNING_KEY must be set (at least 32 random characters) when email is on in"
                " production: it signs the unsubscribe links in every email"
            )
        if DEVELOPMENT_WEBHOOK_KEY in settings.webhook_encryption_keys:
            raise SystemExit("WEBHOOK_ENCRYPTION_KEY must not be the development key in production")
    return settings


def _from_env() -> Settings:
    return Settings(
        database_url=os.environ.get("DATABASE_URL", "postgresql:///compromised"),
        web_origins=tuple(
            o.strip()
            for o in os.environ.get("WEB_ORIGINS", "http://localhost:3000").split(",")
            if o.strip()
        ),
        user_agent=os.environ.get(
            "USER_AGENT",
            "Compromised/0.1 (+https://github.com/NikoTsiolas/Compromised.io)",
        ),
        environment=os.environ.get("ENVIRONMENT", "development"),
        grouping=Grouping.from_env(),
        anthropic_api_key=os.environ.get("ANTHROPIC_API_KEY") or None,
        enrichment_daily_cap=_int("ENRICHMENT_DAILY_CAP", 500),
        publisher_images=os.environ.get("PUBLISHER_IMAGES", "on").strip().lower()
        not in ("off", "0", "false", "no"),
        publisher_images_off_for=frozenset(
            s.strip()
            for s in os.environ.get("PUBLISHER_IMAGES_OFF_FOR", "").split(",")
            if s.strip()
        ),
        test_now=_test_now(),
        rate_limit_per_minute=_int("RATE_LIMIT_PER_MINUTE", 120),
        rate_limit_lookup_per_minute=_int("RATE_LIMIT_LOOKUP_PER_MINUTE", 20),
        rate_limit_web_per_minute=_int("RATE_LIMIT_WEB_PER_MINUTE", 3000),
        trusted_proxy_header=os.environ.get("TRUSTED_PROXY_HEADER", "").strip() or None,
        web_server_token=os.environ.get("WEB_SERVER_TOKEN", "").strip() or None,
        rate_limit_sign_in_per_hour=_int("RATE_LIMIT_SIGN_IN_PER_HOUR", 10),
        rate_limit_engagement_per_minute=_int("RATE_LIMIT_ENGAGEMENT_PER_MINUTE", 30),
        serve_unreviewed_guidance=_flag(
            "SERVE_UNREVIEWED_GUIDANCE",
            os.environ.get("ENVIRONMENT", "development") != "production",
        ),
        mail_provider=_mail_provider(),
        resend_api_key=os.environ.get("RESEND_API_KEY", "").strip() or None,
        mail_from=os.environ.get("MAIL_FROM", "").strip() or "Compromised <sign-in@localhost>",
        mail_sink_dir=os.environ.get("MAIL_SINK_DIR", "").strip() or ".mail-sink",
        site_url=(os.environ.get("SITE_URL", "").strip().rstrip("/") or _default_site_url()),
        alert_levels=_list("ALERT_LEVELS", "act_now,worth_checking"),
        team_excluded_sources=frozenset(_list("TEAM_EXCLUDED_SOURCES", "ransomware-live")),
        link_signing_key=os.environ.get("LINK_SIGNING_KEY", "").strip() or DEVELOPMENT_LINK_KEY,
        webhook_encryption_keys=_webhook_keys(),
    )


def _list(name: str, default: str) -> tuple[str, ...]:
    raw = os.environ.get(name)
    raw = default if raw is None else raw
    return tuple(dict.fromkeys(v.strip().lower() for v in raw.split(",") if v.strip()))


def _webhook_keys() -> tuple[str, ...]:
    """WEBHOOK_ENCRYPTION_KEY, comma-separated. Unset outside production: the development key;
    unset in production: none, so chat channels are off."""
    raw = os.environ.get("WEBHOOK_ENCRYPTION_KEY", "").strip()
    if raw:
        return tuple(k.strip() for k in raw.split(",") if k.strip())
    if os.environ.get("ENVIRONMENT", "development") == "production":
        return ()
    return (DEVELOPMENT_WEBHOOK_KEY,)


def _test_now() -> datetime | None:
    raw = os.environ.get("TEST_NOW", "").strip()
    if not raw or os.environ.get("ENVIRONMENT", "development") != "test":
        return None
    return datetime.fromisoformat(raw).astimezone(UTC)


def _mail_provider() -> str | None:
    """MAIL_PROVIDER, lower case. Unset outside production means the development sink, so a
    local checkout can sign in with no setup; unset in production means no email at all."""
    raw = os.environ.get("MAIL_PROVIDER", "").strip().lower()
    if raw:
        return raw
    return None if os.environ.get("ENVIRONMENT", "development") == "production" else "sink"


def _default_site_url() -> str | None:
    if os.environ.get("ENVIRONMENT", "development") == "production":
        return None
    return "http://localhost:3000"


def _flag(name: str, default: bool) -> bool:
    raw = os.environ.get(name, "").strip().lower()
    if not raw:
        return default
    return raw in ("1", "true", "yes", "on")


def _int(name: str, default: int) -> int:
    raw = os.environ.get(name, "").strip()
    if not raw:
        return default
    try:
        return int(raw)
    except ValueError:
        raise SystemExit(f"{name} must be a whole number, got {raw!r}") from None
