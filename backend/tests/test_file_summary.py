import pytest
from fastapi.testclient import TestClient

import main
from services.file_summary import summary_request


@pytest.fixture
def folder(tmp_path, monkeypatch):
    (tmp_path / "notes.txt").write_text("DBMS exam is on Monday.", encoding="utf-8")
    (tmp_path / "my password.txt").write_text("hunter2", encoding="utf-8")
    (tmp_path / "plan.pdf").write_bytes(b"%PDF")
    monkeypatch.setenv("JARVIS_FOLDERS", f"college={tmp_path}")
    return tmp_path


@pytest.mark.parametrize("text", [
    "summarise file notes",
    "summarize notes.txt",
    "read my notes from college",
    "notes file ka summary do",
])
def test_reads_the_named_file(folder, text):
    assert "DBMS exam" in summary_request(text)["prompt"]


def test_general_topics_are_left_to_the_ai(folder):
    assert summary_request("summarise the french revolution") is None
    assert summary_request("what is a summary") is None


def test_private_and_unsupported_files_are_not_sent(folder):
    assert "private" in summary_request("summarise file password")["reply"]
    assert "could not read" in summary_request("summarise file plan")["reply"]


def test_two_matches_asks_which_one(folder):
    (folder / "notes2.txt").write_text("x", encoding="utf-8")
    (folder / "old notes.txt").write_text("x", encoding="utf-8")
    assert "Which one" in summary_request("summarise file note")["reply"]


def test_chat_returns_the_summary(folder, monkeypatch):
    async def fake_generate_response(message, history, memories=None, **kwargs):
        return {"reply": "Exam on Monday."}

    monkeypatch.setattr(main, "generate_response", fake_generate_response)
    reply = TestClient(main.app).post(
        "/api/chat", json={"message": "summarise file notes"}
    ).json()["reply"]
    assert reply == "Summary of notes.txt:\nExam on Monday."


@pytest.mark.parametrize("text", [
    "summarise the README for SONAR-X",
    "Jarvis, summarize the readme of sonar x project.",
    "summarise readme from sonarx",
])
def test_folder_can_be_said_in_different_ways(tmp_path, monkeypatch, text):
    (tmp_path / "README.md").write_text("Sonar project.", encoding="utf-8")
    monkeypatch.setenv("JARVIS_FOLDERS", f"sonarx={tmp_path}")
    assert "Sonar project." in summary_request(text)["prompt"]
