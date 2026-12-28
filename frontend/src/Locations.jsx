import { useEffect, useState } from "react";
import { api } from "./services/api";

const input = "rounded border border-slate-300 px-3 py-2";
const button = "cursor-pointer rounded bg-blue-700 px-3 py-1 text-white";

export default function Locations({ role }) {
  const admin = ["super_admin", "hr_admin"].includes(role);
  const [data, setData] = useState({ items: [], people: [], today: "" });
  const [at, setAt] = useState({ latitude: "", longitude: "" });
  const [message, setMessage] = useState("");
  const load = () => api("/locations").then(setData).catch((e) => setMessage(e.message));
  useEffect(() => { load(); }, []);

  async function send(path, body) {
    try {
      await api(path, { method: "POST", body: JSON.stringify(body) });
      setMessage("Saved");
      load();
    } catch (e) {
      setMessage(e.message);
    }
  }

  const locate = () => navigator.geolocation.getCurrentPosition(
    ({ coords }) => setAt({ latitude: coords.latitude, longitude: coords.longitude }),
    () => setMessage("Allow location access"), { enableHighAccuracy: true });

  function submit(e) {
    e.preventDefault();
    send("/locations", { ...Object.fromEntries(new FormData(e.target)), ...at });
  }

  return (
    <main className="mx-auto max-w-4xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">{admin ? "Office locations" : "Work from home"}</h1>
      <p>Today is a working day type: <strong>{data.today}</strong></p>
      <form onSubmit={submit} className="grid gap-2 sm:grid-cols-2">
        {admin ? (
          <select className={input} name="employee_id" aria-label="Employee" required>
            {data.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        ) : (
          <>
            <label className="text-sm">From<input className={`${input} block w-full`} name="start_date" type="date" required /></label>
            <label className="text-sm">To<input className={`${input} block w-full`} name="end_date" type="date" required /></label>
          </>
        )}
        <input className={input} name="name" minLength={3} aria-label="Address" placeholder="Address or office name" required />
        {["latitude", "longitude"].map((k) => (
          <input key={k} className={input} type="number" step="any" aria-label={k} placeholder={k} required
            value={at[k]} onChange={(e) => setAt({ ...at, [k]: e.target.value })} />
        ))}
        <button type="button" className={button} onClick={locate}>Use my current location</button>
        <button className={button}>{admin ? "Set office" : "Request work from home"}</button>
      </form>
      {message && <p role="status" className="font-semibold text-blue-700">{message}</p>}
      <ul className="divide-y divide-slate-200">
        {data.items.map((w) => (
          <li key={w.id} className="flex flex-wrap justify-between gap-2 py-2">
            <span>{w.who} · {w.kind} · {w.name} {w.start && `· ${w.start} to ${w.end}`} · <strong>{w.status.toLowerCase()}</strong></span>
            {w.can_decide && (
              <span className="flex gap-2">
                <button className={button} onClick={() => send(`/locations/${w.id}/decide`, { approve: true })}>Approve</button>
                <button className={button} onClick={() => send(`/locations/${w.id}/decide`, { approve: false })}>Reject</button>
              </span>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
