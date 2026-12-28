import { useEffect, useState } from "react";
import { api } from "./services/api";

const input = "rounded border border-slate-300 px-3 py-2";
const button = "cursor-pointer rounded px-3 py-1 text-white";
const show = (t) => new Date(t).toLocaleString();

export default function Requests({ role }) {
  const hasProfile = ["employee", "manager"].includes(role);
  const [items, setItems] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [kind, setKind] = useState("BREAK");
  const [message, setMessage] = useState("");

  const load = () => api("/requests").then(setItems).catch((e) => setMessage(e.message));

  useEffect(() => {
    load();
    if (hasProfile) api("/attendance/me").then(setSessions).catch((e) => setMessage(e.message));
    const timer = setInterval(load, 15000);
    return () => clearInterval(timer);
  }, []);

  async function send(path, body, success) {
    setMessage("");
    try {
      await api(path, { method: "POST", body: JSON.stringify(body) });
      setMessage(success);
      await load();
      return true;
    } catch (e) {
      setMessage(e.message);
      return false;
    }
  }

  async function submit(e) {
    e.preventDefault();
    const form = e.target;
    const values = Object.fromEntries(new FormData(form));
    const body = { kind, note: values.note };
    if (kind === "CORRECTION") {
      body.session_id = Number(values.session_id);
      body.clock_out = new Date(values.time).toISOString();
    } else {
      body.start_time = new Date(values.time).toISOString();
      body.minutes = Number(values.minutes);
    }
    if (await send("/requests", body, "Request sent")) form.reset();
  }

  return (
    <main className="mx-auto max-w-4xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Requests</h1>
      {hasProfile && (
        <form onSubmit={submit} className="grid gap-2 sm:grid-cols-2">
          <select className={input} aria-label="Request type" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="BREAK">Break</option>
            <option value="MEETING">Meeting</option>
            <option value="CORRECTION">Attendance correction</option>
          </select>
          {kind === "CORRECTION" ? (
            <select className={input} name="session_id" aria-label="Session" required>
              {sessions.filter((s) => s.clock_out).map((s) => (
                <option key={s.id} value={s.id}>{show(s.clock_in)} to {show(s.clock_out)}</option>
              ))}
            </select>
          ) : (
            <input className={input} name="minutes" type="number" min="1" max="480" aria-label="Minutes" placeholder="Minutes" required />
          )}
          <label className="text-sm">
            {kind === "CORRECTION" ? "Correct clock-out time" : "Start time"}
            <input className={`${input} block w-full`} name="time" type="datetime-local" required />
          </label>
          <input className={input} name="note" minLength={3} maxLength={300} aria-label="Reason" placeholder="Reason" required />
          <button className={`${button} bg-blue-700 sm:col-span-2`}>Send request</button>
        </form>
      )}
      {message && <p role="status" className="font-semibold text-blue-700">{message}</p>}
      {items.length === 0 && <p className="text-slate-500">No requests yet.</p>}
      <ul className="divide-y divide-slate-200">
        {items.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <span>
              {r.name} · {r.kind.toLowerCase()} · {r.start_time ? `${show(r.start_time)} to ` : "new clock-out "}
              {show(r.end_time)} · {r.note} · <strong>{r.status.toLowerCase()}</strong>
            </span>
            {r.can_decide && role !== "employee" && (
              <span className="flex gap-2">
                <button className={`${button} bg-green-700`} onClick={() => send(`/requests/${r.id}/decide`, { approve: true }, "Approved")}>Approve</button>
                <button className={`${button} bg-red-700`} onClick={() => send(`/requests/${r.id}/decide`, { approve: false }, "Rejected")}>Reject</button>
              </span>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
