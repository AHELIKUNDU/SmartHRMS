import { useEffect, useState } from "react";
import { api } from "./services/api";

const hours = (s) => {
  const mins = Math.floor((new Date(s.clock_out ?? Date.now()) - new Date(s.clock_in)) / 60000);
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
};

export default function Attendance({ onChange }) {
  const [sessions, setSessions] = useState([]);
  const [error, setError] = useState("");
  const open = sessions.find((s) => !s.clock_out);

  const load = () => api("/attendance/me").then(setSessions).catch((e) => setError(e.message));

  useEffect(() => {
    load();
    const timer = setInterval(load, 15000);
    return () => clearInterval(timer);
  }, []);

  async function toggle() {
    setError("");
    try {
      let body;
      if (!open) {
        const { coords } = await new Promise((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, () => reject(new Error("Allow location access to clock in")),
            { enableHighAccuracy: true, timeout: 15000 }));
        body = JSON.stringify({ latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy });
      }
      await api(`/attendance/${open ? "clock-out" : "clock-in"}`, { method: "POST", body });
      onChange?.();
    } catch (e) {
      setError(e.message);
    }
    load();
  }

  return (
    <section className="mx-auto max-w-4xl p-6">
      <h2 className="text-xl font-semibold">Attendance</h2>
      <button onClick={toggle} className="mt-3 rounded bg-blue-700 px-4 py-2 text-white">
        {open ? "Clock out" : "Clock in"}
      </button>
      {error && <p role="alert" className="mt-2 text-red-700">{error}</p>}
      <ul className="mt-3 divide-y divide-slate-200">
        {sessions.map((s) => (
          <li key={s.id} className="py-2">
            {new Date(s.clock_in).toLocaleString()} to{" "}
            {s.clock_out ? new Date(s.clock_out).toLocaleTimeString() : "now"} ({hours(s)})
            {s.reason && s.reason !== "MANUAL" && (s.reason === "CORRECTED" ? " · corrected" : ` · automatic: ${s.reason}`)}
          </li>
        ))}
      </ul>
    </section>
  );
}
