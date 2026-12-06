import pytest
from fastapi.testclient import TestClient

import database
import main


@pytest.fixture
def ai_calls(monkeypatch):
    """Replace the real Gemini call with a fake one and record how it is used."""
    calls = []

    async def fake_generate_response(message, history, memories=None):
        calls.append({"message": message, "memories": memories})
        return {"reply": f"echo: {message}"}

    monkeypatch.setattr(main, "generate_response", fake_generate_response)
    return calls


@pytest.fixture
def client(ai_calls):
    return TestClient(main.app)


def send(client, text):
    return client.post("/api/chat", json={"message": text}).json()["reply"]


def test_remember_and_list(client, ai_calls):
    assert send(client, "/remember my name is Mudit") == "Got it, I will remember that."

    assert "1. my name is Mudit" in send(client, "/memories")
    assert ai_calls == []  # commands never call the AI


def test_forget_removes_a_memory(client):
    send(client, "/remember my name is Mudit")

    assert send(client, "/forget 1") == "Done, I forgot that."
    assert "nothing saved" in send(client, "/memories")


def test_forget_unknown_number(client):
    assert "could not find" in send(client, "/forget 99")
    assert "could not find" in send(client, "/forget abc")


def test_saved_memories_are_sent_to_the_ai(client, ai_calls):
    send(client, "/remember my name is Mudit")

    send(client, "hello")

    assert ai_calls[0]["memories"][0]["content"] == "my name is Mudit"


def test_too_long_memory_is_rejected(client):
    reply = send(client, "/remember " + "x" * 201)

    assert "too long" in reply
    assert database.list_memories() == []


def test_natural_remember_phrase_saves_a_fact(client, ai_calls):
    reply = send(client, "Remember that my name is Mudit.")

    assert reply == "Got it, I will remember that."
    assert database.list_memories()[0]["content"] == "my name is Mudit"
    assert ai_calls == []