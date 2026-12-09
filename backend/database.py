import sqlite3
import uuid
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path

# The database file lives in D:\JARVIS\data\jarvis.db
DB_PATH = Path(__file__).resolve().parents[1] / "data" / "jarvis.db"


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def get_connection() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db() -> None:
    """Create the tables if they do not exist yet."""
    with closing(get_connection()) as conn, conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS conversations (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                conversation_id TEXT NOT NULL
                    REFERENCES conversations(id) ON DELETE CASCADE,
                role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
                content TEXT NOT NULL,
                                timestamp TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS memories (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                content TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
                        CREATE TABLE IF NOT EXISTS tasks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                done INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );
            """
        )


def create_conversation(title: str = "New conversation") -> dict:
    conversation = {"id": str(uuid.uuid4()), "title": title, "created_at": _now()}
    with closing(get_connection()) as conn, conn:
        conn.execute(
            "INSERT INTO conversations (id, title, created_at) VALUES (?, ?, ?)",
            (conversation["id"], conversation["title"], conversation["created_at"]),
        )
    return conversation


def list_conversations() -> list[dict]:
    with closing(get_connection()) as conn:
        rows = conn.execute(
            "SELECT id, title, created_at FROM conversations ORDER BY created_at DESC"
        ).fetchall()
    return [dict(row) for row in rows]


def add_message(conversation_id: str, role: str, content: str) -> dict:
    message = {"role": role, "content": content, "timestamp": _now()}
    with closing(get_connection()) as conn, conn:
        conn.execute(
            "INSERT INTO messages (conversation_id, role, content, timestamp) "
            "VALUES (?, ?, ?, ?)",
            (conversation_id, role, content, message["timestamp"]),
        )
    return message


def get_messages(conversation_id: str) -> list[dict]:
    with closing(get_connection()) as conn:
        rows = conn.execute(
            "SELECT role, content, timestamp FROM messages "
            "WHERE conversation_id = ? ORDER BY id",
            (conversation_id,),
        ).fetchall()
    return [dict(row) for row in rows]


def delete_conversation(conversation_id: str) -> None:
    with closing(get_connection()) as conn, conn:
        conn.execute("DELETE FROM conversations WHERE id = ?", (conversation_id,))


def conversation_exists(conversation_id: str) -> bool:
    with closing(get_connection()) as conn:
        row = conn.execute(
            "SELECT 1 FROM conversations WHERE id = ?", (conversation_id,)
        ).fetchone()
    return row is not None
def add_memory(content: str) -> dict:
    memory = {"content": content, "created_at": _now()}
    with closing(get_connection()) as conn, conn:
        cursor = conn.execute(
            "INSERT INTO memories (content, created_at) VALUES (?, ?)",
            (memory["content"], memory["created_at"]),
        )
        memory["id"] = cursor.lastrowid
    return memory


def list_memories() -> list[dict]:
    with closing(get_connection()) as conn:
        rows = conn.execute(
            "SELECT id, content, created_at FROM memories ORDER BY id"
        ).fetchall()
    return [dict(row) for row in rows]


def delete_memory(memory_id: int) -> bool:
    with closing(get_connection()) as conn, conn:
        cursor = conn.execute("DELETE FROM memories WHERE id = ?", (memory_id,))
    return cursor.rowcount > 0



def add_task(title: str) -> dict:
    created_at = _now()
    with closing(get_connection()) as conn, conn:
        cursor = conn.execute(
            "INSERT INTO tasks (title, created_at) VALUES (?, ?)",
            (title, created_at),
        )
    return {"id": cursor.lastrowid, "title": title, "done": False, "created_at": created_at}


def list_tasks() -> list[dict]:
    with closing(get_connection()) as conn:
        rows = conn.execute(
            "SELECT id, title, done, created_at FROM tasks ORDER BY done, id"
        ).fetchall()
    return [{**dict(row), "done": bool(row["done"])} for row in rows]


def set_task_done(task_id: int, done: bool) -> bool:
    with closing(get_connection()) as conn, conn:
        cursor = conn.execute(
            "UPDATE tasks SET done = ? WHERE id = ?", (int(done), task_id)
        )
    return cursor.rowcount > 0


def delete_task(task_id: int) -> bool:
    with closing(get_connection()) as conn, conn:
        cursor = conn.execute("DELETE FROM tasks WHERE id = ?", (task_id,))
    return cursor.rowcount > 0


def delete_all_conversations() -> int:
    """Delete every chat. Their messages are removed with them."""
    with closing(get_connection()) as conn, conn:
        cursor = conn.execute("DELETE FROM conversations")
    return cursor.rowcount