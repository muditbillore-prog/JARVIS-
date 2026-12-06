import pytest
from fastapi.testclient import TestClient

import main


@pytest.fixture
def ai_calls(monkeypatch):
    """Replace the real Gemini call with a fake one and record how it is used."""
    calls = []

    async def fake_generate_response(message, history, memories=None):
        calls.append({"message": message, "history": history})
        return {"reply": f"echo: {message}"}

    monkeypatch.setattr(main, "generate_response", fake_generate_response)
    return calls


@pytest.fixture
def client(ai_calls):
    return TestClient(main.app)


def test_health_check(client):
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json()["status"] == "online"


def test_create_and_list_conversation(client):
    created = client.post("/api/conversations", json={"title": "hello"})

    assert created.status_code == 201

    listed = client.get("/api/conversations").json()

    assert [item["id"] for item in listed] == [created.json()["id"]]
    assert listed[0]["title"] == "hello"


def test_messages_of_missing_conversation_return_404(client):
    response = client.get("/api/conversations/missing-id/messages")

    assert response.status_code == 404


def test_chat_saves_both_messages(client):
    conversation_id = client.post("/api/conversations", json={}).json()["id"]

    response = client.post(
        "/api/chat", json={"message": "hi", "conversation_id": conversation_id}
    )

    assert response.status_code == 200
    assert response.json()["reply"] == "echo: hi"

    messages = client.get(f"/api/conversations/{conversation_id}/messages").json()

    assert [m["role"] for m in messages] == ["user", "assistant"]
    assert [m["content"] for m in messages] == ["hi", "echo: hi"]


def test_second_message_sends_earlier_messages_as_history(client, ai_calls):
    conversation_id = client.post("/api/conversations", json={}).json()["id"]

    client.post("/api/chat", json={"message": "first", "conversation_id": conversation_id})
    client.post("/api/chat", json={"message": "second", "conversation_id": conversation_id})

    history = ai_calls[1]["history"]

    assert [(m["role"], m["content"]) for m in history] == [
        ("user", "first"),
        ("assistant", "echo: first"),
    ]


def test_chat_with_unknown_conversation_returns_404(client):
    response = client.post(
        "/api/chat", json={"message": "hi", "conversation_id": "missing-id"}
    )

    assert response.status_code == 404


def test_chat_rejects_empty_message(client):
    response = client.post("/api/chat", json={"message": ""})

    assert response.status_code == 422


def test_delete_conversation(client):
    conversation_id = client.post("/api/conversations", json={}).json()["id"]

    deleted = client.delete(f"/api/conversations/{conversation_id}")

    assert deleted.status_code == 204
    assert client.get(f"/api/conversations/{conversation_id}/messages").status_code == 404
def test_git_command_skips_the_ai_and_is_saved(client, ai_calls, monkeypatch):
    monkeypatch.setattr(main, "get_git_status", lambda: "fake git status")
    conversation_id = client.post("/api/conversations", json={}).json()["id"]

    response = client.post(
        "/api/chat", json={"message": "/git", "conversation_id": conversation_id}
    )

    assert response.status_code == 200
    assert response.json()["reply"] == "fake git status"
    assert ai_calls == []

    messages = client.get(f"/api/conversations/{conversation_id}/messages").json()

    assert [m["content"] for m in messages] == ["/git", "fake git status"]