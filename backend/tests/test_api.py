import sys
from pathlib import Path

import pytest

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app import MAX_DESCRIPTION_LENGTH, MAX_TITLE_LENGTH, create_app
from models import TodoRepository


@pytest.fixture()
def temp_db_path(tmp_path: Path) -> str:
    return str(tmp_path / "test_todos.db")


@pytest.fixture()
def client(temp_db_path: str):
    app = create_app({"TESTING": True, "DATABASE_PATH": temp_db_path})
    with app.test_client() as test_client:
        yield test_client


class TestTodoRepositoryUnit:
    def test_crud_and_filtering(self, temp_db_path: str) -> None:
        repo = TodoRepository(temp_db_path)
        assert repo.check_health() is True
        assert repo.list_todos() == []

        first = repo.create_todo("Write backend", "Implement SQLite storage")
        second = repo.create_todo("Write tests")

        assert first["id"] != second["id"]
        assert first["completed"] is False
        assert second["description"] == ""

        updated = repo.update_todo(first["id"], completed=True, title="Write backend API")
        assert updated is not None
        assert updated["completed"] is True
        assert updated["title"] == "Write backend API"

        active_items = repo.list_todos(status="active")
        completed_items = repo.list_todos(status="completed")
        assert [item["id"] for item in active_items] == [second["id"]]
        assert [item["id"] for item in completed_items] == [first["id"]]

        assert repo.delete_todo(first["id"]) is True
        assert repo.delete_todo(first["id"]) is False
        assert repo.get_todo(first["id"]) is None


class TestTodoApiIntegration:
    def test_health_endpoint(self, client) -> None:
        resp = client.get("/api/health")
        assert resp.status_code == 200
        assert resp.get_json() == {"status": "ok"}

    def test_create_and_list_todos(self, client) -> None:
        empty_resp = client.get("/api/todos")
        assert empty_resp.status_code == 200
        assert empty_resp.get_json() == []

        create_resp = client.post(
            "/api/todos",
            json={"title": "  Ship Phase 1  ", "description": "  Backend + tests  "},
        )
        assert create_resp.status_code == 201
        created = create_resp.get_json()
        assert created["title"] == "Ship Phase 1"
        assert created["description"] == "Backend + tests"
        assert created["completed"] is False
        assert "created_at" in created
        assert "updated_at" in created

        list_resp = client.get("/api/todos")
        assert list_resp.status_code == 200
        items = list_resp.get_json()
        assert len(items) == 1
        assert items[0]["id"] == created["id"]

        get_resp = client.get(f"/api/todos/{created['id']}")
        assert get_resp.status_code == 200
        assert get_resp.get_json()["title"] == "Ship Phase 1"

    def test_create_validation_errors(self, client) -> None:
        assert client.post("/api/todos", data="not json").status_code == 400
        assert client.post("/api/todos", json={}).status_code == 400
        assert client.post("/api/todos", json={"title": "   "}).status_code == 400
        assert client.post("/api/todos", json={"title": 123}).status_code == 400
        assert (
            client.post("/api/todos", json={"title": "x" * (MAX_TITLE_LENGTH + 1)}).status_code
            == 400
        )
        assert (
            client.post(
                "/api/todos",
                json={"title": "Valid", "description": 42},
            ).status_code
            == 400
        )
        assert (
            client.post(
                "/api/todos",
                json={"title": "Valid", "description": "d" * (MAX_DESCRIPTION_LENGTH + 1)},
            ).status_code
            == 400
        )

    def test_status_filter_query_param(self, client) -> None:
        t1 = client.post("/api/todos", json={"title": "Task 1"}).get_json()
        t2 = client.post("/api/todos", json={"title": "Task 2"}).get_json()
        client.put(f"/api/todos/{t1['id']}", json={"completed": True})

        all_items = client.get("/api/todos?status=all").get_json()
        active_items = client.get("/api/todos?status=active").get_json()
        completed_items = client.get("/api/todos?status=completed").get_json()

        assert len(all_items) == 2
        assert [item["id"] for item in active_items] == [t2["id"]]
        assert [item["id"] for item in completed_items] == [t1["id"]]

        bad_filter = client.get("/api/todos?status=archived")
        assert bad_filter.status_code == 400

    def test_update_todo_and_validation(self, client) -> None:
        created = client.post(
            "/api/todos", json={"title": "Initial", "description": "Old"}
        ).get_json()
        todo_id = created["id"]

        update_resp = client.put(
            f"/api/todos/{todo_id}",
            json={"title": "Updated", "description": "New", "completed": True},
        )
        assert update_resp.status_code == 200
        updated = update_resp.get_json()
        assert updated["title"] == "Updated"
        assert updated["description"] == "New"
        assert updated["completed"] is True

        # Partial update
        partial_resp = client.put(f"/api/todos/{todo_id}", json={"completed": False})
        assert partial_resp.status_code == 200
        assert partial_resp.get_json()["completed"] is False
        assert partial_resp.get_json()["title"] == "Updated"

        # Invalid updates
        assert client.put(f"/api/todos/{todo_id}", json={}).status_code == 400
        assert client.put(f"/api/todos/{todo_id}", json={"title": ""}).status_code == 400
        assert client.put(f"/api/todos/{todo_id}", json={"completed": "yes"}).status_code == 400
        assert client.put("/api/todos/99999", json={"completed": True}).status_code == 404

    def test_delete_todo(self, client) -> None:
        created = client.post("/api/todos", json={"title": "Delete me"}).get_json()
        todo_id = created["id"]

        del_resp = client.delete(f"/api/todos/{todo_id}")
        assert del_resp.status_code == 200
        assert del_resp.get_json()["id"] == todo_id

        assert client.get(f"/api/todos/{todo_id}").status_code == 404
        assert client.delete(f"/api/todos/{todo_id}").status_code == 404
