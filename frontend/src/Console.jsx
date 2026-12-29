import { useEffect, useState } from "react";
import { api } from "./services/api";

const card = "rounded-xl border border-slate-200 bg-white p-4";

export default function Console({ onApprovals }) {
  const [data, setData] = useState(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const load = () => api("/orbit/overview").then(setData).catch((e) => setMessage(e.message));
    load();
    const timer = setInterval(load, 20000);
    return () => clearInterval(timer);
  }, []);

  if (!data) return <p>{message || "Loading overview…"}</p>;
  const kpis = [["Active headcount", data.headcount, "#4F46E5"], ["Present today", data.present, "#10B981"],
    ["Late today", data.late, "#F59E0B"], ["Not in yet", data.not_in, "#EF4444"],
    ["On leave", data.on_leave, "#0EA5E9"], ["Pending approvals", data.pending, "#F59E0B"]];

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        {kpis.map(([label, value, colour]) => (
          <div key={label} className={card} style={{ borderTop: `3px solid ${colour}` }}>
            <p className="text-sm text-slate-500">{label}</p>
            <p className="num text-3xl font-semibold">{value}</p>
          </div>
        ))}
      </div>
      {data.pending > 0 && (
        <button onClick={onApprovals} className="rounded-lg px-4 py-2 font-semibold text-white" style={{ background: "#4F46E5" }}>
          Review approvals
        </button>
      )}
      <div className={card}>
        <h3 className="mb-2 font-semibold">Exception alerts</h3>
        {data.alerts.length === 0 && <p className="text-slate-500">Nothing needs attention.</p>}
        <ul className="space-y-1">
          {data.alerts.map((a, i) => (
            <li key={i} className={`rounded-lg px-3 py-2 text-sm ${a.level === "rose" ? "bg-rose-50 text-rose-800" : "bg-amber-50 text-amber-800"}`}>{a.text}</li>
          ))}
        </ul>
      </div>
      <div className={`${card} overflow-x-auto`}>
        <h3 className="mb-2 font-semibold">Audit trail</h3>
        <table className="w-full text-left text-sm">
          <thead className="text-slate-500"><tr><th className="py-2">When</th><th>Who</th><th>Action</th></tr></thead>
          <tbody>
            {data.audit.map((a) => (
              <tr key={a.id} className="border-t border-slate-100">
                <td className="py-2">{new Date(a.at).toLocaleString()}</td>
                <td>{a.who}</td>
                <td>{a.action.replaceAll("_", " ").toLowerCase()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
