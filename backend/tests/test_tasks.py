from fastapi.testclient import TestClient

import database
import main


def test_task_lifecycle(tmp_path, monkeypatch):
    # Use a temporary database so real data is not touched.
    monkeypatch.setattr(database, "DB_PATH", tmp_path / "test.db")
    database.init_db()
    client = TestClient(main.app)

    created = client.post("/api/tasks", json={"title": "  Study DBMS  "})
    assert created.status_code == 201
    task_id = created.json()["id"]
    assert created.json()["title"] == "Study DBMS"

    assert client.patch(f"/api/tasks/{task_id}", json={"done": True}).status_code == 204
    assert client.get("/api/tasks").json()[0]["done"] is True

    assert client.delete(f"/api/tasks/{task_id}").status_code == 204
    assert client.get("/api/tasks").json() == []
    assert client.delete(f"/api/tasks/{task_id}").status_code == 404


def test_blank_task_is_rejected(tmp_path, monkeypatch):
    monkeypatch.setattr(database, "DB_PATH", tmp_path / "test.db")
    database.init_db()
    client = TestClient(main.app)

    assert client.post("/api/tasks", json={"title": "   "}).status_code == 422