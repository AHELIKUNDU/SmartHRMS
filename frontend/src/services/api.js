export async function api(path, options = {}) {
  const token = sessionStorage.getItem("token");
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  if (typeof options.body === "string") headers["Content-Type"] = "application/json";
  const res = await fetch(`/api/v1${path}`, { ...options, headers });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && token) {
      sessionStorage.removeItem("token");
      window.location.reload();
    }
    const detail = typeof body?.detail === "string" ? body.detail : null;
    throw new Error(detail ?? `Request failed (${res.status}). Check the backend.`);
  }
  return body;
}
