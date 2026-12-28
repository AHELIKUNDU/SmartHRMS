import { useEffect, useState } from "react";
import { api } from "./services/api";

const hm = (m) => `${Math.floor(m / 60)}h ${m % 60}m`;
const time = (v) => (v ? new Date(v).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "–");
const card = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";
const action = "rounded-xl px-4 py-3 font-semibold text-white shadow-sm disabled:opacity-50";

export default function MyDashboard() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () => api("/me/summary").then(setData).catch((e) => setMessage(e.message));

  useEffect(() => {
    if (!open) return;
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [open]);

  async function punch() {
    if (data.clocked_in && !window.confirm("End your work session?")) return;
    setBusy(true);
    setMessage("");
    try {
      await api(`/attendance/${data.clocked_in ? "clock-out" : "clock-in"}`, { method: "POST" });
    } catch (e) {
      setMessage(e.message);
    }
    await load();
    setBusy(false);
  }

  function goTo(name) {
    const tab = [...document.querySelectorAll("nav button")]
      .find((b) => b.textContent.trim().toLowerCase() === name);
    if (!tab) return setMessage(`There is no ${name} tab for your login`);
    setOpen(false);
    tab.click();
    setTimeout(() => tab.scrollIntoView({ behavior: "smooth" }), 100);
  }

  function download() {
    const rows = [["Day", "First in", "Last out", "Gross minutes", "Effective minutes"],
      ...data.days.map((d) => [d.day, time(d.first_in), time(d.last_out), d.gross_minutes, d.effective_minutes])];
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([rows.map((r) => r.join(",")).join("\n")], { type: "text/csv" }));
    link.download = "my-hours.csv";
    link.click();
    URL.revokeObjectURL(link.href);
  }

  if (!open)
    return (
      <div className="mx-auto max-w-4xl px-6 pt-4">
        <button onClick={() => { setMessage(""); setOpen(true); }} className={`${action} bg-indigo-600`}>Open my dashboard</button>
      </div>
    );

  const today = data?.days.at(-1);
  const focus = today?.gross_minutes ? Math.round((today.effective_minutes / today.gross_minutes) * 100) : 0;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-100 p-6">
      <div className="mx-auto max-w-4xl space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold">My dashboard</h2>
          <button onClick={() => setOpen(false)} className="rounded-lg border border-slate-300 bg-white px-4 py-2">Close</button>
        </div>
        {message && <p role="alert" className="text-red-700">{message}</p>}
        {data && (
          <>
            <div className="grid gap-3 sm:grid-cols-4">
              {[["Gross hours today", hm(today.gross_minutes)], ["Effective hours today", hm(today.effective_minutes)],
                ["Effective share", `${focus}%`], ["First in", time(today.first_in)]].map(([label, value]) => (
                <div key={label} className={card}>
                  <p className="text-sm text-slate-500">{label}</p>
                  <p className="text-2xl font-bold">{value}</p>
                </div>
              ))}
            </div>
            <div className={card}>
              <h3 className="mb-3 font-semibold">Actions</h3>
              <div className="flex flex-wrap gap-3">
                <button disabled={busy} onClick={punch} className={`${action} ${data.clocked_in ? "bg-red-600" : "bg-green-600"}`}>
                  {data.clocked_in ? "Clock out" : "Clock in"}
                </button>
                <button onClick={() => goTo("leave")} className={`${action} bg-blue-600`}>Apply leave</button>
                <button onClick={() => goTo("requests")} className={`${action} bg-amber-600`}>Request break, meeting or correction</button>
                <button onClick={download} className={`${action} bg-slate-700`}>Download my hours</button>
              </div>
            </div>
            <div className={`${card} overflow-x-auto`}>
              <h3 className="mb-3 font-semibold">Last 7 days</h3>
              <table className="w-full text-left text-sm">
                <thead className="text-slate-500">
                  <tr><th className="py-2">Day</th><th>First in</th><th>Last out</th><th>Gross</th><th>Effective</th></tr>
                </thead>
                <tbody>
                  {[...data.days].reverse().map((d) => (
                    <tr key={d.day} className="border-t border-slate-100">
                      <td className="py-2">{d.day}</td><td>{time(d.first_in)}</td><td>{time(d.last_out)}</td>
                      <td>{hm(d.gross_minutes)}</td><td className="font-semibold">{hm(d.effective_minutes)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-3 text-xs text-slate-500">
                Gross is first clock-in to last clock-out. Effective is clocked-in time minus idle, sleep and lid-closed time; approved meetings still count.
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
