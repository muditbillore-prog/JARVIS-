from fastapi.testclient import TestClient

import main
from services.chat_search import parse_search_request, search_chats

CONVERSATIONS = [
    {"id": "a", "title": "Crop talk"},
    {"id": "b", "title": "Voice ideas"},
    {"id": "c", "title": "Empty chat"},
]

MESSAGES = {
    "a": [
        {"role": "user", "content": "How do I train the CropAI model faster?"},
        {"role": "assistant", "content": "Use a smaller image size for CropAI."},
    ],
    "b": [{"role": "user", "content": "Add a wake word to JARVIS"}],
    "c": [],
}


def get_messages(conversation_id):
    return MESSAGES[conversation_id]


def test_search_phrases_are_recognised():
    assert parse_search_request("/search cropai") == "cropai"
    assert parse_search_request("search my chats for wake word") == "wake word"
    assert parse_search_request("Find in my conversations about CropAI.") == "CropAI"


def test_ordinary_sentences_are_not_search_requests():
    for phrase in ["search the web", "I will search later", "/search x", "hello"]:
        assert parse_search_request(phrase) is None, phrase


def test_finds_one_match_per_chat_with_title():
    reply = search_chats("cropai", CONVERSATIONS, get_messages)
    assert 'found "cropai" in 1 chat' in reply
    assert "Crop talk (You)" in reply
    assert "Voice ideas" not in reply


def test_finds_in_several_chats():
    reply = search_chats("a", CONVERSATIONS, get_messages)
    assert "Crop talk" in reply
    assert "Voice ideas" in reply


def test_nothing_found():
    reply = search_chats("zebra", CONVERSATIONS, get_messages)
    assert 'nothing found for "zebra"' in reply


def test_earlier_search_replies_are_not_matched_again():
    messages = {
        "a": [
            {"role": "user", "content": "/search zebra"},
            {"role": "assistant", "content": 'Chat search: nothing found for "zebra".'},
        ]
    }
    reply = search_chats("zebra", [{"id": "a", "title": "T"}], lambda i: messages[i])
    assert "nothing found" in reply


def test_chat_command_searches_without_calling_the_ai(monkeypatch):
    ai_calls = []

    async def fake_generate_response(message, history, memories=None, **kwargs):
        ai_calls.append(message)
        return {"reply": "echo"}

    monkeypatch.setattr(main, "generate_response", fake_generate_response)
    monkeypatch.setattr(main.database, "list_conversations", lambda: CONVERSATIONS)
    monkeypatch.setattr(main.database, "get_messages", get_messages)

    reply = TestClient(main.app).post(
        "/api/chat", json={"message": "/search wake word"}
    ).json()["reply"]
    assert "Voice ideas" in reply
    assert ai_calls == []