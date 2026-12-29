from urllib.parse import parse_qs, urlsplit

import pytest
from fastapi.testclient import TestClient

import main
from services import email_draft


@pytest.fixture
def opened(monkeypatch):
    urls = []
    monkeypatch.setattr(email_draft.webbrowser, "open", lambda url: urls.append(url) or True)
    return urls


@pytest.mark.parametrize("text", [
    "write a mail to HR for an internship",
    "Jarvis, draft an email to my teacher about leave.",
    "write a leave mail to my professor",
    "HR ko internship ke liye mail likho",
])
def test_email_requests_are_recognised(text):
    assert email_draft.is_email_request(text)


@pytest.mark.parametrize("text", [
    "what is an email",
    "open gmail",
    "add task write a mail to HR",
    "write a poem about mail",
    "write an email validation function",
])
def test_other_messages_are_not_email_requests(text):
    assert not email_draft.is_email_request(text)


def test_draft_opens_gmail_with_fields_filled(opened):
    email_draft.open_email_draft(
        "write a mail to hr@example.com", "Subject: Internship & more\n\nHello,\nI am interested."
    )
    fields = parse_qs(urlsplit(opened[0]).query)
    assert fields["to"] == ["hr@example.com"]
    assert fields["su"] == ["Internship & more"]
    assert fields["body"] == ["Hello,\nI am interested."]


def test_long_draft_is_left_out_of_the_link(opened):
    reply = email_draft.open_email_draft("write a mail", "Subject: Hi\n\n" + "word " * 600)
    assert len(opened[0]) <= email_draft.MAX_URL_LENGTH
    assert "copy the text" in reply


def test_chat_writes_and_opens_the_draft(monkeypatch, opened):
    async def fake_generate_response(message, history, memories=None, **kwargs):
        return {"reply": "Subject: Leave\n\nDear Sir, I need leave."}

    monkeypatch.setattr(main, "generate_response", fake_generate_response)
    result = TestClient(main.app).post(
        "/api/chat", json={"message": "write a mail about leave"}
    ).json()

    assert result["provider"] == "email"
    assert "Dear Sir, I need leave." in result["reply"]
    assert len(opened) == 1
