import pytest
from fastapi.testclient import TestClient

import main
from services.notes_rag import notes_request, split_chunks


@pytest.fixture
def notes(tmp_path, monkeypatch):
    (tmp_path / "dbms.txt").write_text(
        "Normalization removes duplicate data from tables.\n\nA join combines rows of two tables.",
        encoding="utf-8",
    )
    (tmp_path / "os.md").write_text("Deadlock: processes wait for each other forever.", encoding="utf-8")
    (tmp_path / "passwords.txt").write_text("deadlock hunter2", encoding="utf-8")
    monkeypatch.setenv("JARVIS_NOTES_DIR", str(tmp_path))
    return tmp_path


@pytest.mark.parametrize("text", [
    "ask my notes what is deadlock",
    "/notes deadlock",
    "What do my notes say about deadlocks?",
    "Jarvis, search my notes for deadlock",
    "notes mein deadlock kya hai",
])
def test_finds_the_matching_note(notes, text):
    found = notes_request(text)
    assert found["sources"] == ["os.md"]
    assert "hunter2" not in found["prompt"]


def test_other_messages_are_ignored(notes):
    for text in ("what is deadlock", "summarise my notes", "add task read my notes"):
        assert notes_request(text) is None


def test_no_match_does_not_call_the_ai(notes):
    assert "nothing about" in notes_request("ask my notes about photosynthesis")["reply"]


def test_missing_folder_is_explained(tmp_path, monkeypatch):
    monkeypatch.setenv("JARVIS_NOTES_DIR", str(tmp_path / "none"))
    assert "no notes folder" in notes_request("/notes joins")["reply"]


def test_long_text_is_split():
    chunks = split_chunks("word " * 1000)
    assert len(chunks) > 1 and all(len(chunk) <= 800 for chunk in chunks)


def test_chat_answers_from_notes_and_names_the_file(notes, monkeypatch):
    async def fake_generate_response(message, history, memories=None, **kwargs):
        assert "combines rows" in message
        return {"reply": "A join combines rows."}

    monkeypatch.setattr(main, "generate_response", fake_generate_response)
    reply = TestClient(main.app).post(
        "/api/chat", json={"message": "ask my notes what is a join"}
    ).json()["reply"]
    assert reply == "A join combines rows.\n\nFrom your notes: dbms.txt"


def _make_pdf(path, text):
    """Write a tiny one-page PDF without any extra library."""
    stream = f"BT /F1 12 Tf 72 720 Td ({text}) Tj ET".encode()
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R "
        b"/Resources << /Font << /F1 5 0 R >> >> >>",
        b"<< /Length %d >>\nstream\n%s\nendstream" % (len(stream), stream),
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    data, offsets = b"%PDF-1.4\n", []
    for number, body in enumerate(objects, 1):
        offsets.append(len(data))
        data += b"%d 0 obj\n%s\nendobj\n" % (number, body)
    table = len(data)
    data += b"xref\n0 6\n0000000000 65535 f \n"
    data += b"".join(b"%010d 00000 n \n" % offset for offset in offsets)
    data += b"trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % table
    path.write_bytes(data)


def test_reads_text_from_a_pdf(notes):
    _make_pdf(notes / "network.pdf", "A router forwards packets between networks.")
    found = notes_request("ask my notes what does a router do")
    assert found["sources"] == ["network.pdf"]
    assert "forwards packets" in found["prompt"]


def test_a_broken_pdf_is_skipped(notes):
    (notes / "broken.pdf").write_bytes(b"not a pdf")
    assert notes_request("ask my notes what is deadlock")["sources"] == ["os.md"]
