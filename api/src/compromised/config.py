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


def load() -> Settings:
    settings = _from_env()
    if settings.environment == "production" and (
        "*" in settings.web_origins or not settings.web_origins
    ):
        raise SystemExit("WEB_ORIGINS must list the site's own origins in production, not '*'")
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
    )


def _test_now() -> datetime | None:
    raw = os.environ.get("TEST_NOW", "").strip()
    if not raw or os.environ.get("ENVIRONMENT", "development") != "test":
        return None
    return datetime.fromisoformat(raw).astimezone(UTC)


def _int(name: str, default: int) -> int:
    raw = os.environ.get(name, "").strip()
    if not raw:
        return default
    try:
        return int(raw)
    except ValueError:
        raise SystemExit(f"{name} must be a whole number, got {raw!r}") from None
