const API_BASE = "/api";

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await response.json()
    : null;

  if (!response.ok) {
    const message =
      (data && (data.error || data.message)) ||
      `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return data;
}

export function fetchTodos(status = "all") {
  const query = status && status !== "all" ? `?status=${encodeURIComponent(status)}` : "";
  return request(`/todos${query}`);
}

export function createTodo({ title, description = "" }) {
  return request("/todos", {
    method: "POST",
    body: JSON.stringify({ title, description }),
  });
}

export function updateTodo(id, updates) {
  return request(`/todos/${id}`, {
    method: "PUT",
    body: JSON.stringify(updates),
  });
}

export function deleteTodo(id) {
  return request(`/todos/${id}`, {
    method: "DELETE",
  });
}
