import { useEffect, useState } from "react";
import { api } from "./services/api";

const LABELS = { ACTIVE: "Active", INACTIVE_PENDING: "Pending check", EXEMPT: "On approved time", CLOCKED_OUT: "Clocked out" };
const duration = (m) => `${Math.floor(m / 60)}h ${m % 60}m`;
const button = "cursor-pointer rounded px-3 py-1 text-white disabled:cursor-wait disabled:opacity-50";

function Card({ label, value }) {
  return (
    <div className="rounded-lg border border-slate-200 p-4">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="text-2xl font-semibold">{value}</p>
    </div>
  );
}

function downloadCsv(team) {
  const rows = [["Code", "Name", "Status", "Minutes today"],
    ...team.map((p) => [p.code, p.name, LABELS[p.status], p.today_minutes])];
  const cell = (v) => `"${String(v).replace(/^([=+\-@])/, "'$1").replaceAll('"', '""')}"`;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([rows.map((r) => r.map(cell).join(",")).join("\n")], { type: "text/csv" }));
  link.download = "attendance-today.csv";
  link.click();
  URL.revokeObjectURL(link.href);
}

export default function Dashboard({ role }) {
  const [data, setData] = useState(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () => api("/dashboard").then(setData).catch((e) => setMessage(e.message));

  useEffect(() => {
    load();
    const timer = setInterval(load, 15000);
    return () => clearInterval(timer);
  }, []);

  async function approve(person, kind, minutes) {
    setBusy(true);
    setMessage("");
    try {
      await api("/approvals", { method: "POST", body: JSON.stringify({ employee_id: person.id, kind, minutes }) });
      setMessage(`${kind === "BREAK" ? "Break" : "Meeting"} approved for ${person.name} (${minutes} minutes)`);
      await load();
    } catch (e) {
      setMessage(e.message);
    }
    setBusy(false);
  }

  if (!data) return <p className="p-6">{message || "Loading…"}</p>;
  const { me, team, alerts } = data;
  const count = (test) => team.filter(test).length;

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6">
      {me && (
        <div className="grid gap-3 sm:grid-cols-3">
          <Card label="My status" value={LABELS[me.status]} />
          <Card label="Worked today" value={duration(me.today_minutes)} />
          <Card label="Laptop" value={me.online ? "Online" : "Offline"} />
          {me.last_auto_reason && <p className="text-sm text-slate-500 sm:col-span-3">Last automatic clock-out: {me.last_auto_reason}</p>}
        </div>
      )}
      {role !== "employee" && (
        <>
          <div className="grid gap-3 sm:grid-cols-4">
            <Card label="Team members" value={team.length} />
            <Card label="Clocked in" value={count((p) => p.status !== "CLOCKED_OUT")} />
            <Card label="Pending checks" value={count((p) => p.status === "INACTIVE_PENDING")} />
            <Card label="Laptops online" value={count((p) => p.online)} />
          </div>
          <section>
            <div className="flex justify-between">
              <h2 className="text-xl font-semibold">Team today</h2>
              <button onClick={() => downloadCsv(team)} className="cursor-pointer text-blue-700">Download CSV</button>
            </div>
            {message && <p role="status" className="py-2 font-semibold text-blue-700">{message}</p>}
            {team.length === 0 && <p className="text-slate-500">No employees are assigned to you.</p>}
            <ul className="divide-y divide-slate-200">
              {team.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <span>{p.name} · {LABELS[p.status]} · {duration(p.today_minutes)} · {p.online ? "online" : "offline"}</span>
                  <span className="flex gap-2">
                    <button disabled={busy} onClick={() => approve(p, "BREAK", 15)}
                      className={`${button} bg-blue-700 hover:bg-blue-800`}>
                      Approve 15 min break
                    </button>
                    <button disabled={busy} onClick={() => approve(p, "MEETING", 60)}
                      className={`${button} bg-green-700 hover:bg-green-800`}>
                      Approve 1 h meeting
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h2 className="text-xl font-semibold">Recent automatic clock-outs</h2>
            {alerts.length === 0 && <p className="text-slate-500">None yet.</p>}
            <ul className="divide-y divide-slate-200">
              {alerts.map((a) => (
                <li key={a.id} className="py-2">
                  {a.name} · {a.reason} · {new Date(a.time).toLocaleString()} · email {a.email.toLowerCase().replace("_", " ")}
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </main>
  );
}
