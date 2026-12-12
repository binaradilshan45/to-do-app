import os
from typing import Any, Dict, Optional, Tuple

from flask import Flask, Response, jsonify, request
from flask_cors import CORS

from models import TodoRepository

MAX_TITLE_LENGTH = 200
MAX_DESCRIPTION_LENGTH = 1000
VALID_STATUSES = {"all", "active", "completed"}


def _validate_title(value: Any) -> Tuple[Optional[str], Optional[str]]:
    if not isinstance(value, str):
        return None, "Field 'title' must be a string."
    cleaned = value.strip()
    if not cleaned:
        return None, "Field 'title' cannot be empty."
    if len(cleaned) > MAX_TITLE_LENGTH:
        return None, f"Field 'title' cannot exceed {MAX_TITLE_LENGTH} characters."
    return cleaned, None


def _validate_description(value: Any) -> Tuple[Optional[str], Optional[str]]:
    if value is None:
        return "", None
    if not isinstance(value, str):
        return None, "Field 'description' must be a string."
    cleaned = value.strip()
    if len(cleaned) > MAX_DESCRIPTION_LENGTH:
        return None, f"Field 'description' cannot exceed {MAX_DESCRIPTION_LENGTH} characters."
    return cleaned, None


def create_app(test_config: Optional[Dict[str, Any]] = None) -> Flask:
    app = Flask(__name__)
    CORS(app, resources={r"/api/*": {"origins": "*"}})

    default_db_path = os.environ.get("DATABASE_PATH", "./todos.db")
    app.config["DATABASE_PATH"] = default_db_path

    if test_config:
        app.config.update(test_config)

    repo = TodoRepository(app.config["DATABASE_PATH"])
    app.config["TODO_REPO"] = repo

    @app.get("/api/health")
    def health_check() -> Tuple[Response, int]:
        try:
            if repo.check_health():
                return jsonify({"status": "ok"}), 200
        except Exception as exc:
            return jsonify({"status": "error", "detail": str(exc)}), 503
        return jsonify({"status": "error"}), 503

    @app.get("/api/todos")
    def list_todos() -> Tuple[Response, int]:
        status = request.args.get("status", "all").strip().lower()
        if status not in VALID_STATUSES:
            return (
                jsonify(
                    {
                        "error": "Invalid 'status' filter. Must be one of: all, active, completed."
                    }
                ),
                400,
            )
        todos = repo.list_todos(status=status)
        return jsonify(todos), 200

    @app.get("/api/todos/<int:todo_id>")
    def get_todo(todo_id: int) -> Tuple[Response, int]:
        todo = repo.get_todo(todo_id)
        if todo is None:
            return jsonify({"error": "Todo not found."}), 404
        return jsonify(todo), 200

    @app.post("/api/todos")
    def create_todo() -> Tuple[Response, int]:
        payload = request.get_json(silent=True)
        if not isinstance(payload, dict):
            return jsonify({"error": "Request body must be a valid JSON object."}), 400

        if "title" not in payload:
            return jsonify({"error": "Field 'title' is required."}), 400

        title, title_err = _validate_title(payload["title"])
        if title_err is not None or title is None:
            return jsonify({"error": title_err}), 400

        description, desc_err = _validate_description(payload.get("description", ""))
        if desc_err is not None or description is None:
            return jsonify({"error": desc_err}), 400

        created = repo.create_todo(title=title, description=description)
        return jsonify(created), 201

    @app.put("/api/todos/<int:todo_id>")
    def update_todo(todo_id: int) -> Tuple[Response, int]:
        payload = request.get_json(silent=True)
        if not isinstance(payload, dict):
            return jsonify({"error": "Request body must be a valid JSON object."}), 400

        updatable_keys = {"title", "description", "completed"}
        if not any(key in payload for key in updatable_keys):
            return (
                jsonify(
                    {
                        "error": "At least one of 'title', 'description', or 'completed' must be provided."
                    }
                ),
                400,
            )

        title: Optional[str] = None
        if "title" in payload:
            title, title_err = _validate_title(payload["title"])
            if title_err is not None:
                return jsonify({"error": title_err}), 400

        description: Optional[str] = None
        if "description" in payload:
            description, desc_err = _validate_description(payload["description"])
            if desc_err is not None:
                return jsonify({"error": desc_err}), 400

        completed: Optional[bool] = None
        if "completed" in payload:
            if not isinstance(payload["completed"], bool):
                return jsonify({"error": "Field 'completed' must be a boolean."}), 400
            completed = payload["completed"]

        updated = repo.update_todo(
            todo_id,
            title=title,
            description=description,
            completed=completed,
        )
        if updated is None:
            return jsonify({"error": "Todo not found."}), 404

        return jsonify(updated), 200

    @app.delete("/api/todos/<int:todo_id>")
    def delete_todo(todo_id: int) -> Tuple[Response, int]:
        deleted = repo.delete_todo(todo_id)
        if not deleted:
            return jsonify({"error": "Todo not found."}), 404
        return jsonify({"message": "Todo deleted.", "id": todo_id}), 200

    @app.errorhandler(404)
    def handle_not_found(_error: Any) -> Tuple[Response, int]:
        return jsonify({"error": "Resource not found."}), 404

    @app.errorhandler(405)
    def handle_method_not_allowed(_error: Any) -> Tuple[Response, int]:
        return jsonify({"error": "Method not allowed."}), 405

    return app


if __name__ == "__main__":
    application = create_app()
    port = int(os.environ.get("PORT", "5000"))
    application.run(host="0.0.0.0", port=port, debug=os.environ.get("FLASK_DEBUG") == "1")
