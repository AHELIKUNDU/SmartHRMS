import { useEffect, useState } from "react";
import { api } from "./services/api";

const input = "rounded border border-slate-300 px-3 py-2";
const button = "cursor-pointer rounded px-3 py-1 text-white";

export default function Leave({ role }) {
  const [data, setData] = useState({ items: [], balances: {}, holidays: [] });
  const [message, setMessage] = useState("");

  const load = () => api("/leaves").then(setData).catch((e) => setMessage(e.message));
  useEffect(() => { load(); }, []);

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

  async function submit(e, path, success) {
    e.preventDefault();
    const form = e.target;
    if (await send(path, Object.fromEntries(new FormData(form)), success)) form.reset();
  }

  return (
    <main className="mx-auto max-w-4xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Leave</h1>
      <p>{Object.entries(data.balances).map(([k, v]) => `${k.toLowerCase()}: ${v} days left`).join(" · ")}</p>
      {["employee", "manager"].includes(role) && (
        <form onSubmit={(e) => submit(e, "/leaves", "Leave request sent")} className="grid gap-2 sm:grid-cols-2">
          <select className={input} name="kind" aria-label="Leave type">
            <option value="CASUAL">Casual</option>
            <option value="SICK">Sick</option>
            <option value="EARNED">Earned</option>
          </select>
          <input className={input} name="reason" minLength={3} maxLength={300} aria-label="Reason" placeholder="Reason" required />
          <label className="text-sm">From<input className={`${input} block w-full`} name="start_date" type="date" required /></label>
          <label className="text-sm">To<input className={`${input} block w-full`} name="end_date" type="date" required /></label>
          <button className={`${button} bg-blue-700 sm:col-span-2`}>Apply for leave</button>
        </form>
      )}
      {message && <p role="status" className="font-semibold text-blue-700">{message}</p>}
      <ul className="divide-y divide-slate-200">
        {data.items.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <span>{x.name} · {x.kind.toLowerCase()} · {x.start} to {x.end} ({x.days} days) · {x.reason} · <strong>{x.status.toLowerCase()}</strong></span>
            <span className="flex gap-2">
              {x.can_decide && (
                <>
                  <button className={`${button} bg-green-700`} onClick={() => send(`/leaves/${x.id}/decide`, { approve: true }, "Approved")}>Approve</button>
                  <button className={`${button} bg-red-700`} onClick={() => send(`/leaves/${x.id}/decide`, { approve: false }, "Rejected")}>Reject</button>
                </>
              )}
              {x.can_cancel && <button className={`${button} bg-slate-600`} onClick={() => send(`/leaves/${x.id}/cancel`, {}, "Cancelled")}>Cancel</button>}
            </span>
          </li>
        ))}
      </ul>
      <h2 className="text-xl font-semibold">Upcoming holidays</h2>
      <ul>{data.holidays.map((h) => <li key={h.day}>{h.day} · {h.name}</li>)}</ul>
      {["super_admin", "hr_admin"].includes(role) && (
        <form onSubmit={(e) => submit(e, "/leaves/holidays", "Holiday saved")} className="flex flex-wrap gap-2">
          <input className={input} name="day" type="date" aria-label="Holiday date" required />
          <input className={input} name="name" minLength={2} aria-label="Holiday name" placeholder="Holiday name" required />
          <button className={`${button} bg-blue-700`}>Add holiday</button>
        </form>
      )}
    </main>
  );
}
