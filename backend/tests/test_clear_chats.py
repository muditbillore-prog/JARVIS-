from fastapi.testclient import TestClient

import database
import main


def test_clear_all_chats_removes_chats_and_messages_only(tmp_path, monkeypatch):
    # Use a temporary database so real data is not touched.
    monkeypatch.setattr(database, "DB_PATH", tmp_path / "test.db")
    database.init_db()
    first = database.create_conversation("one")
    second = database.create_conversation("two")
    database.add_message(first["id"], "user", "hello")
    database.add_message(second["id"], "user", "hi")
    database.add_memory("keep me")
    database.add_task("keep me too")

    response = TestClient(main.app).delete("/api/conversations")

    assert response.status_code == 204
    assert database.list_conversations() == []
    assert database.get_messages(first["id"]) == []
    assert database.get_messages(second["id"]) == []
    assert len(database.list_memories()) == 1
    assert len(database.list_tasks()) == 1