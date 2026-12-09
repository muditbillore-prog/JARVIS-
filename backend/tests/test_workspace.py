from fastapi.testclient import TestClient

import database
import main


def make_client(tmp_path, monkeypatch):
    # Use a temporary database so real data is not touched.
    monkeypatch.setattr(database, "DB_PATH", tmp_path / "test.db")
    database.init_db()
    return TestClient(main.app)


def test_git_endpoint_returns_status(tmp_path, monkeypatch):
    client = make_client(tmp_path, monkeypatch)
    monkeypatch.setattr(main, "get_git_status", lambda: "fake status")

    response = client.get("/api/git")

    assert response.status_code == 200
    assert response.json() == {"status": "fake status"}


def test_memories_can_be_listed_and_deleted(tmp_path, monkeypatch):
    client = make_client(tmp_path, monkeypatch)
    memory = database.add_memory("my name is Mudit")

    listed = client.get("/api/memories").json()
    assert [item["content"] for item in listed] == ["my name is Mudit"]

    assert client.delete(f"/api/memories/{memory['id']}").status_code == 204
    assert client.get("/api/memories").json() == []
    assert client.delete(f"/api/memories/{memory['id']}").status_code == 404