import { useState } from "react";

export default function TodoForm({ onAdd, disabled }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [showDescription, setShowDescription] = useState(false);
  const [validationError, setValidationError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setValidationError("Please enter a task title.");
      return;
    }

    setValidationError("");
    setSubmitting(true);
    try {
      await onAdd({
        title: trimmedTitle,
        description: description.trim(),
      });
      setTitle("");
      setDescription("");
      setShowDescription(false);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
    >
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          type="text"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (validationError) setValidationError("");
          }}
          placeholder="What needs to be done?"
          maxLength={200}
          disabled={disabled || submitting}
          aria-label="New task title"
          className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
        />
        <button
          type="submit"
          disabled={disabled || submitting}
          className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? "Adding..." : "Add Task"}
        </button>
      </div>

      {showDescription ? (
        <div className="mt-3">
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional details or notes..."
            rows={2}
            maxLength={1000}
            disabled={disabled || submitting}
            aria-label="Task description"
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
          />
          <button
            type="button"
            onClick={() => {
              setDescription("");
              setShowDescription(false);
            }}
            className="mt-1 text-xs font-medium text-slate-500 hover:text-slate-700"
          >
            Hide notes
          </button>
        </div>
      ) : (
        <div className="mt-2">
          <button
            type="button"
            onClick={() => setShowDescription(true)}
            className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
          >
            + Add description
          </button>
        </div>
      )}

      {validationError && (
        <p role="alert" className="mt-2 text-xs font-medium text-rose-600">
          {validationError}
        </p>
      )}
    </form>
  );
}
