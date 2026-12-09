from fastapi.testclient import TestClient

import database
import main


def test_activity_lists_newest_first(tmp_path, monkeypatch):
    # Use a temporary database so real data is not touched.
    monkeypatch.setattr(database, "DB_PATH", tmp_path / "test.db")
    database.init_db()
    times = iter(["2026-01-01T00:00:01", "2026-01-01T00:00:02", "2026-01-01T00:00:03"])
    monkeypatch.setattr(database, "_now", lambda: next(times))

    database.create_conversation("hello chat")
    database.add_task("study DBMS")
    database.add_memory("my name is Mudit")

    response = TestClient(main.app).get("/api/activity")

    assert response.status_code == 200
    assert [(item["type"], item["text"]) for item in response.json()] == [
        ("memory", "my name is Mudit"),
        ("task", "study DBMS"),
        ("chat", "hello chat"),
    ]