import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from typing import Any, Dict, Iterator, List, Optional


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _row_to_dict(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "title": row["title"],
        "description": row["description"],
        "completed": bool(row["completed"]),
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


class TodoRepository:
    """SQLite-backed persistence layer for To-Do items."""

    def __init__(self, db_path: str) -> None:
        self.db_path = db_path
        self._ensure_directory()
        self.init_db()

    def _ensure_directory(self) -> None:
        if self.db_path == ":memory:":
            return
        parent_dir = os.path.dirname(os.path.abspath(self.db_path))
        if parent_dir:
            os.makedirs(parent_dir, exist_ok=True)

    @contextmanager
    def _connect(self) -> Iterator[sqlite3.Connection]:
        conn = sqlite3.connect(self.db_path, timeout=10.0)
        conn.row_factory = sqlite3.Row
        try:
            conn.execute("PRAGMA journal_mode=WAL;")
            conn.execute("PRAGMA busy_timeout=10000;")
            conn.execute("PRAGMA foreign_keys=ON;")
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def init_db(self) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS todos (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    title TEXT NOT NULL,
                    description TEXT NOT NULL DEFAULT '',
                    completed INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """
            )

    def check_health(self) -> bool:
        with self._connect() as conn:
            row = conn.execute("SELECT 1 AS ok").fetchone()
            return row is not None and row["ok"] == 1

    def list_todos(self, status: str = "all") -> List[Dict[str, Any]]:
        query = "SELECT id, title, description, completed, created_at, updated_at FROM todos"
        params: tuple[Any, ...] = ()

        if status == "active":
            query += " WHERE completed = ?"
            params = (0,)
        elif status == "completed":
            query += " WHERE completed = ?"
            params = (1,)

        query += " ORDER BY id DESC"

        with self._connect() as conn:
            rows = conn.execute(query, params).fetchall()
            return [_row_to_dict(row) for row in rows]

    def get_todo(self, todo_id: int) -> Optional[Dict[str, Any]]:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT id, title, description, completed, created_at, updated_at FROM todos WHERE id = ?",
                (todo_id,),
            ).fetchone()
            return _row_to_dict(row) if row is not None else None

    def create_todo(self, title: str, description: str = "") -> Dict[str, Any]:
        now = _utc_now()
        with self._connect() as conn:
            cursor = conn.execute(
                """
                INSERT INTO todos (title, description, completed, created_at, updated_at)
                VALUES (?, ?, 0, ?, ?)
                """,
                (title, description, now, now),
            )
            todo_id = cursor.lastrowid
            row = conn.execute(
                "SELECT id, title, description, completed, created_at, updated_at FROM todos WHERE id = ?",
                (todo_id,),
            ).fetchone()
            assert row is not None
            return _row_to_dict(row)

    def update_todo(
        self,
        todo_id: int,
        *,
        title: Optional[str] = None,
        description: Optional[str] = None,
        completed: Optional[bool] = None,
    ) -> Optional[Dict[str, Any]]:
        existing = self.get_todo(todo_id)
        if existing is None:
            return None

        new_title = existing["title"] if title is None else title
        new_description = existing["description"] if description is None else description
        new_completed = existing["completed"] if completed is None else completed
        now = _utc_now()

        with self._connect() as conn:
            conn.execute(
                """
                UPDATE todos
                SET title = ?, description = ?, completed = ?, updated_at = ?
                WHERE id = ?
                """,
                (new_title, new_description, int(new_completed), now, todo_id),
            )
            row = conn.execute(
                "SELECT id, title, description, completed, created_at, updated_at FROM todos WHERE id = ?",
                (todo_id,),
            ).fetchone()
            return _row_to_dict(row) if row is not None else None

    def delete_todo(self, todo_id: int) -> bool:
        with self._connect() as conn:
            cursor = conn.execute("DELETE FROM todos WHERE id = ?", (todo_id,))
            return cursor.rowcount > 0
