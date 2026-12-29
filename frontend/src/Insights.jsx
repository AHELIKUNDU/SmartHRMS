import { useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "./services/api";

const COLORS = ["#2563eb", "#16a34a", "#f59e0b", "#dc2626", "#7c3aed", "#0891b2", "#db2777", "#65a30d", "#ea580c", "#475569"];

function Panel({ title, empty, children }) {
  return (
    <div className="rounded-xl border border-slate-200 p-4 shadow-sm">
      <h3 className="mb-2 font-semibold">{title}</h3>
      {empty ? <p className="text-slate-500">No data yet.</p>
        : <ResponsiveContainer width="100%" height={260}>{children}</ResponsiveContainer>}
    </div>
  );
}

const bars = (data, color, label) => (
  <BarChart data={data}>
    <CartesianGrid strokeDasharray="3 3" />
    <XAxis dataKey="name" fontSize={12} />
    <YAxis allowDecimals={false} />
    <Tooltip />
    <Bar dataKey="value" name={label} fill={color} radius={[6, 6, 0, 0]} />
  </BarChart>
);

const donut = (data) => (
  <PieChart>
    <Pie data={data} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90}>
      {data.map((d, i) => <Cell key={d.name} fill={COLORS[i % COLORS.length]} />)}
    </Pie>
    <Tooltip />
    <Legend />
  </PieChart>
);

export default function Insights() {
  const [data, setData] = useState(null);
  const [message, setMessage] = useState("");

  function toggle() {
    if (data) return setData(null);
    setMessage("");
    api("/workforce/insights").then(setData).catch((e) => setMessage(e.message));
  }

  return (
    <section className="mx-auto max-w-5xl px-6 pt-4">
      <button onClick={toggle} className="font-semibold text-blue-700">{data ? "Hide insights" : "Show visual insights"}</button>
      {message && <p role="alert" className="text-red-700">{message}</p>}
      {data && (
        <div className="space-y-4 pt-3">
          <div className="grid gap-3 sm:grid-cols-3">
            {[["Employees", data.employees], ["Present today", data.present_today], ["Hours, last 14 days", data.total_hours]]
              .map(([label, value], i) => (
                <div key={label} className="rounded-xl p-4 text-white" style={{ background: COLORS[i] }}>
                  <p className="text-sm">{label}</p>
                  <p className="text-3xl font-bold">{value}</p>
                </div>
              ))}
          </div>
          <Panel title="Hours and attendance, last 14 days">
            <AreaChart data={data.daily}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="day" fontSize={12} />
              <YAxis />
              <Tooltip />
              <Legend />
              <Area dataKey="hours" name="Hours" stroke={COLORS[0]} fill={COLORS[0]} fillOpacity={0.25} />
              <Area dataKey="present" name="People present" stroke={COLORS[1]} fill={COLORS[1]} fillOpacity={0.25} />
            </AreaChart>
          </Panel>
          <div className="grid gap-4 md:grid-cols-2">
            <Panel title="People by designation" empty={!data.roles.length}>{donut(data.roles)}</Panel>
            <Panel title="How sessions ended" empty={!data.reasons.length}>{donut(data.reasons)}</Panel>
            <Panel title="Arrival time" empty={!data.arrivals.length}>{bars(data.arrivals, COLORS[4], "Arrivals")}</Panel>
            <Panel title="Most hours worked" empty={!data.top.length}>{bars(data.top, COLORS[5], "Hours")}</Panel>
          </div>
        </div>
      )}
    </section>
  );
}
