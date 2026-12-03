"""Deployment configuration (#14): the service runs on documented settings only, and sample
data can never be loaded where it is deployed."""

import re
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from compromised import config, seed
from compromised.api import create_app

ROOT = Path(__file__).resolve().parents[3]
SOURCE = ROOT / "api" / "src" / "compromised"


def documented() -> set[str]:
    text = (ROOT / ".env.example").read_text()
    return set(re.findall(r"^#?\s*([A-Z][A-Z0-9_]+)=", text, flags=re.MULTILINE))


def read_by_code() -> set[str]:
    names = set()
    for path in SOURCE.rglob("*.py"):
        text = path.read_text()
        names |= set(re.findall(r"environ(?:\.get)?[\(\[]\"([A-Z][A-Z0-9_]+)\"", text))
        names |= set(re.findall(r"_int\(\"([A-Z][A-Z0-9_]+)\"", text))
    return names


# Set by the hosting platform itself, never by the owner.
PLATFORM = {"RAILWAY_ENVIRONMENT_NAME"}


def test_every_setting_the_code_reads_is_documented_in_the_example_file():
    missing = read_by_code() - documented() - PLATFORM
    assert not missing, f"document in .env.example: {sorted(missing)}"


def test_the_api_starts_in_production_with_the_documented_settings_alone(database_url, monkeypatch):
    for name in read_by_code():
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("DATABASE_URL", database_url)
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("WEB_ORIGINS", "https://compromised.example")
    monkeypatch.setenv("WEB_SERVER_TOKEN", "s3cret-for-tests")
    monkeypatch.setenv("TRUSTED_PROXY_HEADER", "X-Real-IP")

    settings = config.load()
    with TestClient(create_app()) as client:
        assert client.get("/healthz").json() == {"ok": True}
        assert client.get("/v1/tabs").status_code == 200
    assert settings.anthropic_api_key is None  # AI summaries are optional


@pytest.mark.parametrize(
    "environment",
    [{"ENVIRONMENT": "production"}, {"RAILWAY_ENVIRONMENT_NAME": "production"}],
)
def test_sample_data_refuses_to_load_where_the_service_is_deployed(environment, monkeypatch):
    # On Railway the platform names its environment even if ENVIRONMENT was left unset.
    monkeypatch.delenv("ENVIRONMENT", raising=False)
    monkeypatch.delenv("RAILWAY_ENVIRONMENT_NAME", raising=False)
    for name, value in environment.items():
        monkeypatch.setenv(name, value)

    with pytest.raises(SystemExit, match="refusing"):
        seed.main(["bleepingcomputer=tests/fixtures/real/bleepingcomputer.xml"])


def test_production_with_email_on_refuses_the_development_link_key(monkeypatch):
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("WEB_ORIGINS", "https://compromised.example")
    monkeypatch.setenv("MAIL_PROVIDER", "resend")
    monkeypatch.delenv("LINK_SIGNING_KEY", raising=False)

    with pytest.raises(SystemExit, match="LINK_SIGNING_KEY"):
        config.load()


def test_production_without_a_webhook_key_has_chat_channels_off(monkeypatch):
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("WEB_ORIGINS", "https://compromised.example")
    monkeypatch.delenv("WEBHOOK_ENCRYPTION_KEY", raising=False)
    monkeypatch.delenv("MAIL_PROVIDER", raising=False)

    assert config.load().webhook_encryption_keys == ()
    monkeypatch.setenv("WEBHOOK_ENCRYPTION_KEY", config.DEVELOPMENT_WEBHOOK_KEY)
    with pytest.raises(SystemExit, match="WEBHOOK_ENCRYPTION_KEY"):
        config.load()


def test_alert_levels_must_name_verdicts(monkeypatch):
    monkeypatch.setenv("ALERT_LEVELS", "act_now,panic")

    with pytest.raises(SystemExit, match="ALERT_LEVELS"):
        config.load()
