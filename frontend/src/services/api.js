export async function api(path, options = {}) {
  if (path === "/attendance/clock-in") {
    const { coords } = await new Promise((ok, fail) => navigator.geolocation.getCurrentPosition(
      ok, () => fail(new Error("Allow location access to clock in")), { enableHighAccuracy: true, timeout: 15000 }));
    options = { ...options, body: JSON.stringify({ latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy }) };
  }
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
