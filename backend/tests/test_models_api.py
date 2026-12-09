from fastapi.testclient import TestClient

import main
from services import chat_service


def test_model_info_reports_keys_without_leaking_them(monkeypatch):
    monkeypatch.setattr(chat_service, "API_KEY", "secret-gemini-key")
    monkeypatch.setenv("YOUTUBE_API_KEY", "secret-youtube-key")
    client = TestClient(main.app)

    response = client.get("/api/models")
    data = response.json()

    assert response.status_code == 200
    assert data["model"] == chat_service.MODEL
    assert data["gemini_key_set"] is True
    assert data["youtube_key_set"] is True
    assert "secret-gemini-key" not in response.text
    assert "secret-youtube-key" not in response.text


def test_model_info_when_keys_are_missing(monkeypatch):
    monkeypatch.setattr(chat_service, "API_KEY", None)
    monkeypatch.delenv("YOUTUBE_API_KEY", raising=False)
    client = TestClient(main.app)

    data = client.get("/api/models").json()

    assert data["gemini_key_set"] is False
    assert data["youtube_key_set"] is False