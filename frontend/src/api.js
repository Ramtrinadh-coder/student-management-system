export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function readResponse(response) {
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    throw new ApiError("The server returned an unexpected response.", response.status);
  }
  const payload = await response.json();
  if (!response.ok) {
    throw new ApiError(payload.error || payload.message || "Request failed.", response.status);
  }
  return payload;
}

export async function api(path, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const headers = new Headers(options.headers || {});
  const fetchOptions = {
    ...options,
    method,
    headers,
    credentials: "same-origin",
  };

  if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
    fetchOptions.body = JSON.stringify(options.body);
  }

  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    const csrfResponse = await fetch("/api/auth/csrf-token", {
      credentials: "same-origin",
    });
    const csrfPayload = await readResponse(csrfResponse);
    headers.set("X-CSRFToken", csrfPayload.csrf_token);
  }

  const response = await fetch(path, fetchOptions);
  return readResponse(response);
}
