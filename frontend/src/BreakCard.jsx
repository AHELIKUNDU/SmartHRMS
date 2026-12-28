import { useEffect, useState } from "react";
import { api } from "./services/api";

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export default function BreakCard() {
  const [data, setData] = useState(null);
  const [loadedAt, setLoadedAt] = useState(Date.now());
  const [now, setNow] = useState(Date.now());
  const [message, setMessage] = useState("");

  const apply = (d) => { setData(d); setLoadedAt(Date.now()); setNow(Date.now()); };
  const load = () => api("/breaks/today").then(apply).catch((e) => setMessage(e.message));

  useEffect(() => {
    load();
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const refresh = setInterval(load, 10000);
    return () => { clearInterval(tick); clearInterval(refresh); };
  }, []);

  async function toggle() {
    setMessage("");
    try {
      apply(await api(`/breaks/${data.on_break ? "stop" : "start"}`, { method: "POST" }));
    } catch (e) {
      setMessage(e.message);
      load();
    }
  }

  if (!data) return message ? <p role="alert" className="text-red-700">{message}</p> : null;
  const allowed = data.allowed_minutes * 60;
  const used = Math.min(allowed, data.used_seconds + (data.on_break ? (now - loadedAt) / 1000 : 0));
  const notes = [
    data.late_minutes && `Late by ${data.late_minutes} min`,
    data.early_minutes && `Left ${data.early_minutes} min early`,
    data.overtime_minutes && `Overtime ${data.overtime_minutes} min`,
  ].filter(Boolean);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold">Break · Shift {data.shift}</h3>
          <p className="text-3xl font-bold tabular-nums">{mmss(allowed - used)} <span className="text-base font-normal text-slate-500">left today</span></p>
        </div>
        <button onClick={toggle} disabled={!data.on_break && (!data.clocked_in || used >= allowed)}
          className={`rounded-xl px-6 py-3 font-semibold text-white disabled:opacity-40 ${data.on_break ? "bg-red-600" : "bg-amber-600"}`}>
          {data.on_break ? "End break" : "Start break"}
        </button>
      </div>
      <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full bg-amber-500" style={{ width: `${(used / allowed) * 100}%` }} />
      </div>
      <p className="mt-2 text-sm text-slate-500">
        {mmss(used)} used of {data.allowed_minutes} min{data.on_break ? " · you are on a break" : ""}{!data.clocked_in ? " · clock in to take a break" : ""}
      </p>
      {notes.length > 0 && <p className="mt-1 text-sm font-semibold text-slate-700">{notes.join(" · ")}</p>}
      {message && <p role="alert" className="mt-1 text-red-700">{message}</p>}
    </div>
  );
}
