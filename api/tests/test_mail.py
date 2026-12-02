"""Mail seam (#24): the two implementations of ``compromised.mail.Mailer``. The Resend one is
driven against a recorded transport; no real email is ever sent by the suites."""

import json

import httpx
import pytest

from compromised import config, mail

MESSAGE = mail.Message(
    to="reader@example.com",
    subject="Your sign-in link for Compromised",
    text="Here is your link",
    idempotency_key="key-123",
)


def test_the_development_sink_writes_one_file_per_message_in_sending_order(tmp_path):
    sink = mail.FileSink(tmp_path / "out")
    sink.send(MESSAGE)
    sink.send(mail.Message(to="second@example.com", subject="s", text="t", idempotency_key="k"))

    files = sorted((tmp_path / "out").glob("*.json"))
    assert [json.loads(f.read_text())["to"] for f in files] == [
        "reader@example.com",
        "second@example.com",
    ]
    first = json.loads(files[0].read_text())
    assert first["subject"] == MESSAGE.subject and first["text"] == MESSAGE.text


def test_resend_is_called_as_its_documentation_describes():
    seen = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, json={"id": "49a3999c-0ce1-4ea6-ab68-afcd6dc2e794"})

    mailer = mail.Resend(
        "re_test_key_not_real_123456",
        "Compromised <sign-in@compromised.example>",
        "Compromised/0.1 (+https://github.com/NikoTsiolas/Compromised.io)",
        transport=httpx.MockTransport(handler),
    )
    mailer.send(MESSAGE)

    [request] = seen
    assert request.method == "POST"
    assert str(request.url) == "https://api.resend.com/emails"
    assert request.headers["authorization"] == "Bearer re_test_key_not_real_123456"
    assert request.headers["user-agent"].startswith("Compromised/")
    assert request.headers["idempotency-key"] == "key-123"
    assert json.loads(request.content) == {
        "from": "Compromised <sign-in@compromised.example>",
        "to": ["reader@example.com"],
        "subject": "Your sign-in link for Compromised",
        "text": "Here is your link",
    }


@pytest.mark.parametrize(
    "answer",
    [
        httpx.Response(422, json={"message": "Invalid `to` field: reader@example.com"}),
        httpx.Response(429, json={"message": "Too many requests"}),
        httpx.Response(500, text="reader@example.com failed"),
    ],
)
def test_a_refused_send_fails_without_the_address_or_the_providers_text(answer):
    mailer = mail.Resend(
        "re_test_key_not_real_123456",
        "Compromised <sign-in@compromised.example>",
        "Compromised/0.1",
        transport=httpx.MockTransport(lambda request: answer),
    )

    with pytest.raises(mail.MailFailed) as failed:
        mailer.send(MESSAGE)
    assert "reader@example.com" not in str(failed.value)
    assert failed.value.__cause__ is None and failed.value.__context__ is None


def test_an_unreachable_provider_fails_without_the_address():
    def handler(request):
        raise httpx.ConnectError("could not reach api.resend.com for reader@example.com")

    mailer = mail.Resend("re_x", "a <a@b.example>", "UA", transport=httpx.MockTransport(handler))

    with pytest.raises(mail.MailFailed) as failed:
        mailer.send(MESSAGE)
    assert "reader@example.com" not in str(failed.value)


def test_the_provider_is_chosen_by_configuration(monkeypatch, tmp_path):
    monkeypatch.setenv("ENVIRONMENT", "development")
    monkeypatch.setenv("MAIL_PROVIDER", "resend")
    monkeypatch.setenv("RESEND_API_KEY", "re_test_key_not_real_123456")
    assert isinstance(mail.from_settings(config.load()), mail.Resend)

    monkeypatch.setenv("MAIL_PROVIDER", "sink")
    monkeypatch.setenv("MAIL_SINK_DIR", str(tmp_path))
    assert isinstance(mail.from_settings(config.load()), mail.FileSink)

    monkeypatch.setenv("MAIL_PROVIDER", "resend")
    monkeypatch.delenv("RESEND_API_KEY")
    settings = config.load()
    assert mail.from_settings(settings) is None
    assert settings.sign_in_available is False


def test_an_unknown_provider_is_refused_at_start(monkeypatch):
    monkeypatch.setenv("MAIL_PROVIDER", "smtp")

    with pytest.raises(SystemExit, match="MAIL_PROVIDER"):
        config.load()
