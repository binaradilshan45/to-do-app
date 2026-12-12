import { useEffect, useRef, useState } from "react";

export default function TodoItem({ todo, onToggle, onUpdate, onDelete, busy }) {
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(todo.title);
  const [editDescription, setEditDescription] = useState(todo.description || "");
  const [editError, setEditError] = useState("");
  const titleInputRef = useRef(null);

  useEffect(() => {
    if (isEditing && titleInputRef.current) {
      titleInputRef.current.focus();
      titleInputRef.current.select();
    }
  }, [isEditing]);

  function startEditing() {
    if (busy) return;
    setEditTitle(todo.title);
    setEditDescription(todo.description || "");
    setEditError("");
    setIsEditing(true);
  }

  function cancelEditing() {
    setEditTitle(todo.title);
    setEditDescription(todo.description || "");
    setEditError("");
    setIsEditing(false);
  }

  async function saveEditing() {
    const trimmedTitle = editTitle.trim();
    const trimmedDescription = editDescription.trim();
    if (!trimmedTitle) {
      setEditError("Title cannot be empty.");
      return;
    }

    if (
      trimmedTitle === todo.title &&
      trimmedDescription === (todo.description || "")
    ) {
      setIsEditing(false);
      return;
    }

    const ok = await onUpdate(todo.id, {
      title: trimmedTitle,
      description: trimmedDescription,
    });
    if (ok) {
      setIsEditing(false);
    }
  }

  function handleKeyDown(event) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      saveEditing();
    } else if (event.key === "Escape") {
      cancelEditing();
    }
  }

  return (
    <li
      className={`group rounded-xl border bg-white p-4 shadow-sm transition ${
        todo.completed
          ? "border-slate-200/80 bg-slate-50/70"
          : "border-slate-200 hover:border-slate-300"
      } ${busy ? "opacity-60" : ""}`}
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={() => onToggle(todo)}
          disabled={busy || isEditing}
          aria-label={
            todo.completed
              ? `Mark "${todo.title}" as active`
              : `Mark "${todo.title}" as completed`
          }
          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-1 ${
            todo.completed
              ? "border-emerald-600 bg-emerald-600 text-white"
              : "border-slate-300 bg-white hover:border-indigo-500"
          }`}
        >
          {todo.completed && (
            <svg
              className="h-3.5 w-3.5"
              viewBox="0 0 20 20"
              fill="currentColor"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M16.704 5.29a1 1 0 0 1 .006 1.414l-7.25 7.3a1 1 0 0 1-1.42 0l-3.75-3.77a1 1 0 1 1 1.42-1.41l3.04 3.056 6.54-6.584a1 1 0 0 1 1.414-.006Z"
                clipRule="evenodd"
              />
            </svg>
          )}
        </button>

        <div className="min-w-0 flex-1">
          {isEditing ? (
            <div className="space-y-2">
              <input
                ref={titleInputRef}
                type="text"
                value={editTitle}
                onChange={(e) => {
                  setEditTitle(e.target.value);
                  if (editError) setEditError("");
                }}
                onKeyDown={handleKeyDown}
                maxLength={200}
                disabled={busy}
                aria-label="Edit task title"
                className="w-full rounded-lg border border-indigo-400 px-3 py-1.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              <textarea
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Optional description..."
                rows={2}
                maxLength={1000}
                disabled={busy}
                aria-label="Edit task description"
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-700 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {editError && (
                <p role="alert" className="text-xs font-medium text-rose-600">
                  {editError}
                </p>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={saveEditing}
                  disabled={busy}
                  className="rounded-md bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={cancelEditing}
                  disabled={busy}
                  className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <span className="text-[11px] text-slate-400">
                  Enter to save · Esc to cancel
                </span>
              </div>
            </div>
          ) : (
            <div>
              <p
                onDoubleClick={startEditing}
                title="Double-click to edit"
                className={`cursor-text break-words text-sm font-medium ${
                  todo.completed
                    ? "text-slate-400 line-through"
                    : "text-slate-800"
                }`}
              >
                {todo.title}
              </p>
              {todo.description && (
                <p
                  className={`mt-1 whitespace-pre-wrap break-words text-xs ${
                    todo.completed ? "text-slate-400" : "text-slate-600"
                  }`}
                >
                  {todo.description}
                </p>
              )}
            </div>
          )}
        </div>

        {!isEditing && (
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={startEditing}
              disabled={busy}
              aria-label={`Edit "${todo.title}"`}
              className="rounded-md px-2 py-1 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-indigo-600 disabled:opacity-50"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => onDelete(todo.id)}
              disabled={busy}
              aria-label={`Delete "${todo.title}"`}
              className="rounded-md px-2 py-1 text-xs font-medium text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
            >
              Delete
            </button>
          </div>
        )}
      </div>
    </li>
  );
}
