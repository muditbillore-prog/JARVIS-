from fastapi.testclient import TestClient

import main
from services.code_helper import build_code_prompt


def test_prompt_contains_task_and_code():
    prompt = build_code_prompt("bugs", "  print(x)  ")

    assert "bugs" in prompt.lower()
    assert prompt.endswith("print(x)")


def test_code_help_uses_code_instructions(monkeypatch):
    seen = {}

    async def fake_generate(message, history=None, memories=None, **kwargs):
        seen["message"] = message
        seen["kwargs"] = kwargs
        return {"reply": "ok", "provider": "gemini", "timestamp": "now"}

    monkeypatch.setattr(main, "generate_response", fake_generate)
    client = TestClient(main.app)

    response = client.post("/api/code-help", json={"mode": "explain", "code": "print(1)"})

    assert response.status_code == 200
    assert response.json()["reply"] == "ok"
    assert "print(1)" in seen["message"]
    assert seen["kwargs"]["instructions"] == main.CODE_INSTRUCTIONS


def test_code_help_rejects_bad_input():
    client = TestClient(main.app)

    assert client.post("/api/code-help", json={"mode": "hack", "code": "x"}).status_code == 422
    assert client.post("/api/code-help", json={"mode": "explain", "code": "   "}).status_code == 422