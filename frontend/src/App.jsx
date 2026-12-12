import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createTodo,
  deleteTodo,
  fetchTodos,
  updateTodo,
} from "./api/todos.js";
import FilterBar from "./components/FilterBar.jsx";
import TodoForm from "./components/TodoForm.jsx";
import TodoItem from "./components/TodoItem.jsx";

export default function App() {
  const [todos, setTodos] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyIds, setBusyIds] = useState(() => new Set());

  const loadTodos = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchTodos("all");
      setTodos(data);
    } catch (err) {
      setError(err.message || "Failed to load tasks.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTodos();
  }, [loadTodos]);

  function setItemBusy(id, isBusy) {
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (isBusy) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function handleAddTodo(payload) {
    setError("");
    try {
      const created = await createTodo(payload);
      setTodos((prev) => [created, ...prev]);
    } catch (err) {
      setError(err.message || "Failed to create task.");
      throw err;
    }
  }

  async function handleToggleTodo(todo) {
    setError("");
    setItemBusy(todo.id, true);
    try {
      const updated = await updateTodo(todo.id, { completed: !todo.completed });
      setTodos((prev) =>
        prev.map((item) => (item.id === todo.id ? updated : item))
      );
    } catch (err) {
      setError(err.message || "Failed to update task status.");
    } finally {
      setItemBusy(todo.id, false);
    }
  }

  async function handleUpdateTodo(id, updates) {
    setError("");
    setItemBusy(id, true);
    try {
      const updated = await updateTodo(id, updates);
      setTodos((prev) => prev.map((item) => (item.id === id ? updated : item)));
      return true;
    } catch (err) {
      setError(err.message || "Failed to update task.");
      return false;
    } finally {
      setItemBusy(id, false);
    }
  }

  async function handleDeleteTodo(id) {
    setError("");
    setItemBusy(id, true);
    try {
      await deleteTodo(id);
      setTodos((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err.message || "Failed to delete task.");
    } finally {
      setItemBusy(id, false);
    }
  }

  const counts = useMemo(() => {
    const completed = todos.filter((t) => t.completed).length;
    return {
      all: todos.length,
      active: todos.length - completed,
      completed,
    };
  }, [todos]);

  const filteredTodos = useMemo(() => {
    if (filter === "active") return todos.filter((t) => !t.completed);
    if (filter === "completed") return todos.filter((t) => t.completed);
    return todos;
  }, [todos, filter]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-2xl space-y-5">
        <header className="space-y-1 text-center sm:text-left">
          <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            <span className="h-2 w-2 rounded-full bg-indigo-500" />
            Task Manager
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            To-Do List
          </h1>
          <p className="text-sm text-slate-500">
            Stay organized. Double-click any task title or press Edit to update it inline.
          </p>
        </header>

        <TodoForm onAdd={handleAddTodo} disabled={loading} />

        {error && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            <span>{error}</span>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={loadTodos}
                className="rounded-md bg-rose-100 px-2.5 py-1 text-xs font-semibold text-rose-800 hover:bg-rose-200"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={() => setError("")}
                aria-label="Dismiss error"
                className="rounded-md px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-100"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        <FilterBar
          activeFilter={filter}
          onChange={setFilter}
          counts={counts}
        />

        {loading ? (
          <div className="space-y-3" aria-busy="true" aria-label="Loading tasks">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-16 animate-pulse rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="h-4 w-2/3 rounded bg-slate-200" />
                <div className="mt-2 h-3 w-1/3 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : filteredTodos.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-700">
              {filter === "all"
                ? "No tasks yet"
                : filter === "active"
                ? "No active tasks"
                : "No completed tasks"}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {filter === "all"
                ? "Add your first task above to get started."
                : "Switch filters or update a task to see items here."}
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {filteredTodos.map((todo) => (
              <TodoItem
                key={todo.id}
                todo={todo}
                onToggle={handleToggleTodo}
                onUpdate={handleUpdateTodo}
                onDelete={handleDeleteTodo}
                busy={busyIds.has(todo.id)}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
