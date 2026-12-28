import { useEffect, useState } from "react";
import { api } from "./services/api";
import "./theme.css";

const pad = (n) => String(n).padStart(2, "0");
const millis = (s, now) => Math.max(0, (s.clock_out ? new Date(s.clock_out) : now) - new Date(s.clock_in));
const short = (ms) => `${Math.floor(ms / 3600000)}h ${Math.floor(ms / 60000) % 60}m`;
const timer = (ms) => `${pad(Math.floor(ms / 3600000))}:${pad(Math.floor(ms / 60000) % 60)}:${pad(Math.floor(ms / 1000) % 60)}`;
const time = (v) => new Date(v).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const nice = (v) => (v ? v.replaceAll("_", " ").toLowerCase() : "");
const card = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";

export default function Attendance() {
  const [sessions, setSessions] = useState([]);
  const [now, setNow] = useState(new Date());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const open = sessions.find((s) => !s.clock_out);

  const load = () => api("/attendance/me").then(setSessions).catch((e) => setError(e.message));

  useEffect(() => {
    load();
    const tick = setInterval(() => setNow(new Date()), 1000);
    const refresh = setInterval(load, 15000); // picks up automatic clock-outs
    return () => { clearInterval(tick); clearInterval(refresh); };
  }, []);

  async function punch(path) {
    setBusy(true);
    setError("");
    try {
      await api(`/attendance/${path}`, { method: "POST" });
    } catch (e) {
      setError(e.message);
    }
    await load();
    setConfirming(false);
    setBusy(false);
  }

  const onDay = (date) => sessions
    .filter((s) => new Date(s.clock_in).toDateString() === date.toDateString())
    .reduce((sum, s) => sum + millis(s, now), 0);
  const week = [6, 5, 4, 3, 2, 1, 0].map((n) => {
    const date = new Date(now);
    date.setDate(date.getDate() - n);
    return { label: date.toLocaleDateString([], { weekday: "short" }), ms: onDay(date) };
  });
  const most = Math.max(8 * 3600000, ...week.map((d) => d.ms));
  const big = "h-40 w-40 rounded-full text-xl font-bold text-white shadow-lg transition hover:scale-105 disabled:opacity-50";

  return (
    <section className="mx-auto max-w-4xl space-y-4 px-6 pt-4">
      <div className={`${card} flex flex-wrap items-center justify-between gap-6`}>
        <div>
          <p className="text-slate-500">{now.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" })}</p>
          <p className="text-4xl font-bold tabular-nums">{now.toLocaleTimeString()}</p>
          <p className={`mt-3 inline-block rounded-full px-3 py-1 text-sm font-semibold ${open ? "bg-green-100 text-green-800" : "bg-slate-100 text-slate-600"}`}>
            {open ? `Clocked in since ${time(open.clock_in)}` : "Not clocked in"}
          </p>
          {open && <p className="mt-2 text-2xl tabular-nums text-green-700">{timer(millis(open, now))}</p>}
          <p className="mt-2 text-slate-500">Worked today: <strong>{short(onDay(now))}</strong></p>
        </div>
        <div className="mx-auto text-center">
          {!open && <button disabled={busy} onClick={() => punch("clock-in")} className={`${big} bg-green-600`}>Clock in</button>}
          {open && !confirming && <button onClick={() => setConfirming(true)} className={`${big} bg-red-600`}>Clock out</button>}
          {open && confirming && (
            <div className="space-y-2">
              <p className="font-semibold">End your work session?</p>
              <button disabled={busy} onClick={() => punch("clock-out")} className="mr-2 rounded-lg bg-red-600 px-4 py-2 text-white">Yes, clock out</button>
              <button onClick={() => setConfirming(false)} className="rounded-lg border border-slate-300 px-4 py-2">Cancel</button>
            </div>
          )}
        </div>
        {error && <p role="alert" className="w-full text-red-700">{error}</p>}
      </div>

      <div className={card}>
        <h2 className="mb-3 font-semibold">Last 7 days</h2>
        <div className="flex h-36 items-end gap-3">
          {week.map((d, i) => (
            <div key={i} className="flex h-full flex-1 flex-col items-center justify-end text-xs">
              <span className="text-slate-500">{d.ms > 0 && short(d.ms)}</span>
              <div className="w-full rounded-t bg-blue-500" style={{ height: `${(d.ms / most) * 75}%` }} />
              <span className="mt-1">{d.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className={`${card} overflow-x-auto`}>
        <h2 className="mb-3 font-semibold">Recent sessions</h2>
        {sessions.length === 0 ? <p className="text-slate-500">No sessions yet.</p> : (
          <table className="w-full text-left text-sm">
            <thead className="text-slate-500">
              <tr><th className="py-2">Date</th><th>In</th><th>Out</th><th>Duration</th><th>Note</th></tr>
            </thead>
            <tbody>
              {sessions.slice(0, 10).map((s) => (
                <tr key={s.id} className="border-t border-slate-100">
                  <td className="py-2">{new Date(s.clock_in).toLocaleDateString()}</td>
                  <td>{time(s.clock_in)}</td>
                  <td>{s.clock_out ? time(s.clock_out) : "now"}</td>
                  <td>{short(millis(s, now))}</td>
                  <td className="capitalize text-slate-500">{nice(s.reason)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
