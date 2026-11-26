import pytest

import database


@pytest.fixture(autouse=True)
def temp_database(tmp_path, monkeypatch):
    """Give every test its own empty database so the real one is never touched."""
    monkeypatch.setattr(database, "DB_PATH", tmp_path / "test.db")
    database.init_db()