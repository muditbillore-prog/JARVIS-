import pytest
from fastapi.testclient import TestClient

import main
from services.doc_question import document_request
from services.file_summary import summary_request
from services.privacy import hide_contacts
from tests.test_notes_rag import _make_pdf


@pytest.fixture
def folder(tmp_path, monkeypatch):
    monkeypatch.setenv("JARVIS_FOLDERS", f"downloads={tmp_path}")
    monkeypatch.setenv("JARVIS_NOTES_DIR", str(tmp_path / "none"))
    _make_pdf(tmp_path / "My_Resume.pdf", "Skills: Python. Mail a@b.com Phone +91 98765 43210")
    return tmp_path


@pytest.mark.parametrize("text", [
    "Whats skills i have written in my resume?",
    "what is in my cv",
    "mere resume... meri resume mein kya skills hain",
])
def test_resume_questions_read_the_resume(folder, text):
    prompt = document_request(text)["prompt"]
    assert "Skills: Python" in prompt
    assert "a@b.com" not in prompt and "98765" not in prompt


def test_named_pdf(folder):
    _make_pdf(folder / "syllabus.pdf", "Unit one is databases.")
    assert "databases" in document_request("what is in the syllabus pdf")["prompt"]


@pytest.mark.parametrize("text", [
    "write a mail to HR and attach my resume",
    "add task update my resume",
    "how do I write a good resume",
    "what is a pdf",
])
def test_other_messages_are_ignored(folder, text):
    assert document_request(text) is None


def test_summary_reads_pdf_and_hides_contacts(folder):
    prompt = summary_request("summarise my resume")["prompt"]
    assert "Skills: Python" in prompt and "a@b.com" not in prompt


def test_years_are_not_hidden():
    assert hide_contacts("B.Tech 2022 - 2026, CGPA 8.5") == "B.Tech 2022 - 2026, CGPA 8.5"


def test_chat_answers_and_names_the_file(folder, monkeypatch):
    async def fake_generate_response(message, history, memories=None, **kwargs):
        return {"reply": "Python."}

    monkeypatch.setattr(main, "generate_response", fake_generate_response)
    reply = TestClient(main.app).post(
        "/api/chat", json={"message": "what skills are in my resume"}
    ).json()["reply"]
    assert reply == "Python.\n\nFrom: My_Resume.pdf"
