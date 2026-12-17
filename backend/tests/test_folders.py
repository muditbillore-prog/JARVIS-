import pytest
from fastapi.testclient import TestClient

import main
from services import folders


@pytest.fixture
def setup(monkeypatch, tmp_path):
    """Two fake approved folders (one exists, one does not) and a fake File Explorer."""
    college = tmp_path / "College"
    college.mkdir()
    monkeypatch.setenv("JARVIS_FOLDERS", f"college|कॉलेज={college};missing={tmp_path / 'Nope'}")
    opened = []
    monkeypatch.setattr(folders, "_open_in_explorer", lambda path: opened.append(path))
    return opened, college


def test_folder_phrases_open_the_approved_folder(setup):
    opened, college = setup

    for phrase in [
        "open college folder",
        "Open my College folder.",
        "open folder college",
        "/folder college",
        "open college",
    ]:
        assert folders.open_folder_request(phrase) == "Opened college folder."

    assert opened == [college] * 5


def test_ordinary_sentences_are_ignored(setup):
    opened, _ = setup

    assert folders.open_folder_request("open the door please") is None
    assert folders.open_folder_request("hello there") is None
    assert opened == []


def test_unknown_folder_with_slash_command_lists_choices(setup):
    opened, _ = setup

    reply = folders.open_folder_request("/folder music")

    assert "college" in reply
    assert opened == []


def test_missing_folder_is_reported_not_opened(setup):
    opened, _ = setup

    assert "not found" in folders.open_folder_request("open missing folder")
    assert opened == []


def test_folder_command_in_chat_does_not_call_the_ai(setup, monkeypatch):
    opened, college = setup
    ai_calls = []

    async def fake_generate_response(message, history, memories=None, **kwargs):
        ai_calls.append(message)
        return {"reply": "echo"}

    monkeypatch.setattr(main, "generate_response", fake_generate_response)

    reply = TestClient(main.app).post("/api/chat", json={"message": "open college folder"}).json()["reply"]

    assert reply == "Opened college folder."
    assert opened == [college]
    assert ai_calls == []



def test_hindi_phrases_and_aliases(setup):
    opened, college = setup

    for phrase in [
        "कॉलेज फोल्डर खोल।",
        "कॉलेज फ़ोल्डर खोलो",
        "college folder kholo",
        "open कॉलेज folder",
    ]:
        reply = folders.open_folder_request(phrase)
        assert reply is not None and reply.startswith("Opened")

    assert opened == [college] * 4