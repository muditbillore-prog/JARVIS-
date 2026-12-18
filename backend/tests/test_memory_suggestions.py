from fastapi.testclient import TestClient

import main
from services.memory_suggestions import build_prompt, parse_suggestions


def test_parse_cleans_bullets_numbers_and_none():
    reply = "- Studies B.Tech CS\n2. Builds JARVIS\n* Likes Python\nNONE\n"
    assert parse_suggestions(reply, []) == [
        "Studies B.Tech CS",
        "Builds JARVIS",
        "Likes Python",
    ]


def test_parse_skips_saved_duplicates_and_long_lines():
    reply = "- My name is Mudit\n- " + "x" * 201 + "\n- New fact"
    assert parse_suggestions(reply, ["my name is mudit"]) == ["New fact"]


def test_parse_returns_nothing_for_none():
    assert parse_suggestions("NONE", []) == []


def test_parse_limits_to_five():
    reply = "\n".join(f"- fact {i}" for i in range(10))
    assert len(parse_suggestions(reply, [])) == 5


def test_prompt_uses_only_user_messages():
    messages = [
        {"role": "user", "content": "I study CS"},
        {"role": "assistant", "content": "SECRET-ASSISTANT-TEXT"},
    ]
    prompt = build_prompt(messages, ["likes tea"])
    assert "I study CS" in prompt
    assert "likes tea" in prompt
    assert "SECRET-ASSISTANT-TEXT" not in prompt


def test_unknown_conversation_gives_404(monkeypatch):
    monkeypatch.setattr(main.database, "conversation_exists", lambda _id: False)
    response = TestClient(main.app).post(
        "/api/memory-suggestions", json={"conversation_id": "nope"}
    )
    assert response.status_code == 404


def test_endpoint_returns_suggestions_and_saves_nothing(monkeypatch):
    saved = []

    async def fake_generate_response(message, history, memories=None, **kwargs):
        return {"reply": "- Studies B.Tech CS\n- Builds JARVIS"}

    monkeypatch.setattr(main.database, "conversation_exists", lambda _id: True)
    monkeypatch.setattr(
        main.database,
        "get_messages",
        lambda _id: [{"role": "user", "content": "I study CS and build JARVIS"}],
    )
    monkeypatch.setattr(main.database, "list_memories", lambda: [])
    monkeypatch.setattr(main.database, "add_memory", lambda text: saved.append(text))
    monkeypatch.setattr(main, "generate_response", fake_generate_response)

    response = TestClient(main.app).post(
        "/api/memory-suggestions", json={"conversation_id": "abc"}
    )
    assert response.status_code == 200
    assert response.json()["suggestions"] == ["Studies B.Tech CS", "Builds JARVIS"]
    assert saved == []