import pytest
from fastapi.testclient import TestClient

import main
from services import file_ops


@pytest.fixture
def setup(monkeypatch, tmp_path):
    downloads = tmp_path / "Downloads"
    college = tmp_path / "College"
    downloads.mkdir()
    college.mkdir()
    (downloads / "report.pdf").write_text("hello")
    monkeypatch.setenv("JARVIS_FOLDERS", f"downloads={downloads};college={college}")
    monkeypatch.setattr(file_ops, "_pending", None)
    return downloads, college


def test_copy_asks_first_then_copies(setup):
    downloads, college = setup

    asked = file_ops.handle_file_request("copy report.pdf from downloads to college")
    assert "Say yes or no" in asked
    assert not (college / "report.pdf").exists()  # nothing happens before yes

    assert file_ops.handle_file_request("yes") == "Copied report.pdf to college."
    assert (college / "report.pdf").read_text() == "hello"
    assert (downloads / "report.pdf").exists()


def test_move_removes_the_original_only_after_yes(setup):
    downloads, college = setup

    asked = file_ops.handle_file_request("move report.pdf from downloads to college")
    assert "original will be removed" in asked
    assert (downloads / "report.pdf").exists()

    assert file_ops.handle_file_request("yes") == "Moved report.pdf to college."
    assert not (downloads / "report.pdf").exists()
    assert (college / "report.pdf").exists()


def test_no_cancels(setup):
    downloads, college = setup

    file_ops.handle_file_request("copy report.pdf from downloads to college")

    assert file_ops.handle_file_request("no") == "Okay, I cancelled that."
    assert not (college / "report.pdf").exists()
    assert file_ops.handle_file_request("yes") is None  # nothing left to confirm


def test_never_overwrites_an_existing_file(setup):
    downloads, college = setup
    (college / "report.pdf").write_text("old")

    reply = file_ops.handle_file_request("copy report.pdf from downloads to college")

    assert "will not overwrite" in reply
    assert file_ops.handle_file_request("yes") is None
    assert (college / "report.pdf").read_text() == "old"


def test_file_names_with_paths_are_refused(setup):
    reply = file_ops.handle_file_request("copy ..\\secret.txt from downloads to college")
    assert "just a file name" in reply

    reply = file_ops.handle_file_request("copy a/b.txt from downloads to college")
    assert "just a file name" in reply


def test_unknown_folders(setup):
    assert file_ops.handle_file_request("copy this from my head to paper") is None
    assert "only" in file_ops.handle_file_request("copy report.pdf from downloads to music")


def test_missing_file_is_reported(setup):
    reply = file_ops.handle_file_request("copy nothing.pdf from downloads to college")

    assert "could not find" in reply


def test_yes_without_a_pending_action_is_ignored(setup):
    assert file_ops.handle_file_request("yes") is None


def test_old_requests_expire(setup):
    downloads, college = setup
    file_ops.handle_file_request("copy report.pdf from downloads to college")
    file_ops._pending["expires"] = 0

    assert file_ops.handle_file_request("yes") is None
    assert not (college / "report.pdf").exists()


def test_copy_in_chat_does_not_call_the_ai(setup, monkeypatch):
    downloads, college = setup
    ai_calls = []

    async def fake_generate_response(message, history, memories=None, **kwargs):
        ai_calls.append(message)
        return {"reply": "echo"}

    monkeypatch.setattr(main, "generate_response", fake_generate_response)
    client = TestClient(main.app)

    first = client.post("/api/chat", json={"message": "copy report.pdf from downloads to college"})
    second = client.post("/api/chat", json={"message": "yes"})

    assert "Say yes or no" in first.json()["reply"]
    assert second.json()["reply"] == "Copied report.pdf to college."
    assert (college / "report.pdf").exists()
    assert ai_calls == []