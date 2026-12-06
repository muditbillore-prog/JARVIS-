import asyncio

import httpx
import pytest
from fastapi import HTTPException

from services import chat_service


def run_with_statuses(monkeypatch, statuses):
    """Run a chat request against a fake Gemini that returns these statuses."""
    calls = []
    body = {"candidates": [{"content": {"parts": [{"text": "hi"}]}}]}

    async def fake_post(self, url, **kwargs):
        calls.append(url)
        return httpx.Response(statuses[len(calls) - 1], json=body)

    monkeypatch.setattr(httpx.AsyncClient, "post", fake_post)
    monkeypatch.setattr(chat_service, "API_KEY", "fake-key")
    monkeypatch.setattr(chat_service, "RETRY_DELAYS", (0, 0))
    return calls


def test_retries_when_busy_then_succeeds(monkeypatch):
    calls = run_with_statuses(monkeypatch, [503, 200])

    result = asyncio.run(chat_service.generate_response("hello"))

    assert result["reply"] == "hi"
    assert len(calls) == 2


def test_gives_clear_error_when_still_busy(monkeypatch):
    calls = run_with_statuses(monkeypatch, [503, 503, 503])

    with pytest.raises(HTTPException) as error:
        asyncio.run(chat_service.generate_response("hello"))

    assert error.value.status_code == 503
    assert "busy" in error.value.detail
    assert len(calls) == 3


def test_instructions_include_saved_memories():
    text = chat_service.build_instructions([{"content": "my name is Mudit"}])

    assert "my name is Mudit" in text


def test_instructions_unchanged_without_memories():
    assert chat_service.build_instructions(None) == chat_service.JARVIS_INSTRUCTIONS