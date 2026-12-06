import pytest
from fastapi.testclient import TestClient

import main
from services import actions


@pytest.fixture
def opened(monkeypatch):
    """Replace the real browser with a fake one that records what it was asked to open."""
    urls = []
    monkeypatch.setattr(actions.webbrowser, "open", lambda url: urls.append(url) or True)
    return urls


@pytest.fixture
def ai_calls(monkeypatch):
    calls = []

    async def fake_generate_response(message, history, memories=None):
        calls.append(message)
        return {"reply": f"echo: {message}"}

    monkeypatch.setattr(main, "generate_response", fake_generate_response)
    return calls


@pytest.fixture
def client(ai_calls):
    return TestClient(main.app)


def send(client, text):
    return client.post("/api/chat", json={"message": text}).json()["reply"]


def test_opens_an_approved_site(opened):
    assert actions.open_site("YouTube") == "Opened youtube."
    assert opened == ["https://www.youtube.com"]


def test_refuses_sites_not_in_the_list(opened):
    reply = actions.open_site("evil.com")

    assert "I can only open" in reply
    assert opened == []


def test_open_command_in_chat(client, opened, ai_calls):
    assert send(client, "open youtube") == "Opened youtube."
    assert send(client, "/open gmail") == "Opened gmail."

    assert opened == ["https://www.youtube.com", "https://mail.google.com"]
    assert ai_calls == []  # no AI call needed


def test_normal_sentences_with_open_still_go_to_the_ai(client, opened, ai_calls):
    assert send(client, "open the door please") == "echo: open the door please"

    assert opened == []
    assert ai_calls == ["open the door please"]

def test_spoken_style_names_are_understood(client, opened):
    assert send(client, "Open YouTube.") == "Opened youtube."
    assert send(client, "open you tube") == "Opened youtube."

    assert opened == ["https://www.youtube.com", "https://www.youtube.com"]