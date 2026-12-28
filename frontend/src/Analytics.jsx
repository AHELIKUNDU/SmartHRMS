import { useEffect, useState } from "react";
import { api } from "./services/api";

function Bars({ title, rows, unit }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <section>
      <h2 className="text-xl font-semibold">{title}</h2>
      {rows.length === 0 && <p className="text-slate-500">No data yet.</p>}
      {rows.map((r) => (
        <div key={r.label} className="flex items-center gap-2 py-0.5 text-sm">
          <span className="w-32 truncate">{r.label}</span>
          <span className="h-4 flex-1">
            <span className="block h-4 rounded bg-blue-600" style={{ width: `${(r.value / max) * 100}%` }} />
          </span>
          <span className="w-20 text-right">{r.value} {unit}</span>
        </div>
      ))}
    </section>
  );
}

export default function Analytics() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api(`/analytics?days=${days}`).then(setData).catch((e) => setError(e.message));
  }, [days]);

  if (!data) return <p className="p-6">{error || "Loading…"}</p>;
  const rate = data.auto_total ? Math.round((data.corrected / data.auto_total) * 100) : 0;
  const series = (key) => data.daily.map((d) => ({ label: d.label, value: d[key] }));

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6">
      <div className="flex justify-between">
        <h1 className="text-2xl font-semibold">Attendance analytics</h1>
        <select aria-label="Period" value={days} onChange={(e) => setDays(Number(e.target.value))}
          className="rounded border border-slate-300 px-2">
          {[7, 30, 90].map((n) => <option key={n} value={n}>Last {n} days</option>)}
        </select>
      </div>
      <p className="rounded-lg border border-slate-200 p-4">
        {data.auto_total} automatic clock-outs, {data.corrected} later corrected ({rate}% correction rate)
      </p>
      <Bars title="Total hours per day" rows={series("hours")} unit="h" />
      <Bars title="Employees present per day" rows={series("present")} unit="" />
      <Bars title="Average hours per day by department" rows={data.departments} unit="h" />
      <Bars title="Most late arrivals (after 10:00)" rows={data.late} unit="days" />
      <Bars title="Uncorrected automatic clock-outs by reason" rows={data.reasons} unit="" />
    </main>
  );
}
