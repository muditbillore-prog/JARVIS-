from fastapi.testclient import TestClient

import database
import main


def make_client(tmp_path, monkeypatch):
    # Use a temporary database so real data is not touched.
    monkeypatch.setattr(database, "DB_PATH", tmp_path / "test.db")
    database.init_db()
    return TestClient(main.app)


def test_memory_can_be_added(tmp_path, monkeypatch):
    client = make_client(tmp_path, monkeypatch)

    created = client.post("/api/memories", json={"content": "  I study CS  "})

    assert created.status_code == 201
    assert created.json()["content"] == "I study CS"
    assert [m["content"] for m in client.get("/api/memories").json()] == ["I study CS"]


def test_blank_memory_is_rejected(tmp_path, monkeypatch):
    client = make_client(tmp_path, monkeypatch)

    assert client.post("/api/memories", json={"content": "   "}).status_code == 422


def test_full_memory_is_rejected(tmp_path, monkeypatch):
    client = make_client(tmp_path, monkeypatch)
    monkeypatch.setattr(main, "MAX_MEMORIES", 1)

    assert client.post("/api/memories", json={"content": "one"}).status_code == 201
    assert client.post("/api/memories", json={"content": "two"}).status_code == 409