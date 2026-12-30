import { useEffect, useState } from "react";
import { api } from "./services/api";

const STATUS_META = {
  ACTIVE: {
    label: "Active",
    badge: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20",
    dot: "bg-emerald-500",
  },
  INACTIVE_PENDING: {
    label: "Pending check",
    badge: "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20",
    dot: "bg-amber-500 animate-pulse",
  },
  EXEMPT: {
    label: "On approved time",
    badge: "bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-600/20",
    dot: "bg-sky-500",
  },
  CLOCKED_OUT: {
    label: "Clocked out",
    badge: "bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-500/20",
    dot: "bg-slate-400",
  },
};

const duration = (m = 0) => `${Math.floor(m / 60)}h ${m % 60}m`;

const initials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase())
    .join("") || "?";

function KpiCard({ label, value, subtext, accentColor = "text-slate-900", pillText, pillClass }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
        {pillText && (
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${pillClass}`}>
            {pillText}
          </span>
        )}
      </div>
      <p className={`mt-2 font-mono text-3xl font-bold tracking-tight tabular-nums ${accentColor}`}>
        {value}
      </p>
      {subtext && <p className="mt-1.5 text-xs text-slate-500">{subtext}</p>}
    </div>
  );
}

function downloadCsv(team) {
  const rows = [
    ["Code", "Name", "Status", "Minutes today", "Device"],
    ...team.map((p) => [
      p.code,
      p.name,
      STATUS_META[p.status]?.label || p.status,
      p.today_minutes,
      p.online ? "Online" : "Offline",
    ]),
  ];
  const cell = (v) => `"${String(v ?? "").replace(/^([=+\-@])/, "'$1").replaceAll('"', '""')}"`;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([rows.map((r) => r.map(cell).join(",")).join("\n")], { type: "text/csv" })
  );
  link.download = `attendance-today-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}

export default function Dashboard({ role }) {
  const [data, setData] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  // Filter & search state for the Team table
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const load = () =>
    api("/dashboard")
      .then((res) => {
        setData(res);
        setError("");
      })
      .catch((e) => setError(e.message));

  useEffect(() => {
    load();
    const timer = setInterval(load, 15000);
    return () => clearInterval(timer);
  }, []);

  async function approve(person, kind, minutes) {
    setBusyId(`${person.id}-${kind}`);
    setMessage("");
    setError("");
    try {
      await api("/approvals", {
        method: "POST",
        body: JSON.stringify({ employee_id: person.id, kind, minutes }),
      });
      setMessage(
        `${kind === "BREAK" ? "Break" : "Meeting"} approved for ${person.name} (${minutes} mins)`
      );
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-slate-50 p-6">
        <div className="mx-auto max-w-7xl rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
          {error ? <span className="font-medium text-rose-600">{error}</span> : "Loading live workforce pulse…"}
        </div>
      </div>
    );
  }

  const { me, team = [], alerts = [] } = data;
  const count = (test) => team.filter(test).length;

  const pendingCount = count((p) => p.status === "INACTIVE_PENDING");
  const clockedInCount = count((p) => p.status !== "CLOCKED_OUT");
  const onlineCount = count((p) => p.online);

  const filteredTeam = team.filter((p) => {
    const matchesSearch =
      !search.trim() ||
      p.name?.toLowerCase().includes(search.toLowerCase()) ||
      p.code?.toLowerCase().includes(search.toLowerCase());
    const matchesStatus =
      statusFilter === "ALL" ||
      (statusFilter === "PENDING" && p.status === "INACTIVE_PENDING") ||
      (statusFilter === "ACTIVE" && (p.status === "ACTIVE" || p.status === "EXEMPT")) ||
      (statusFilter === "OUT" && p.status === "CLOCKED_OUT");
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Top Action Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                Live Attendance & Operations Pulse
              </h1>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live · 15s sync
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Real-time desktop agent telemetry, break approvals, and automatic clock-out monitoring.
            </p>
          </div>

          {role !== "employee" && (
            <button
              onClick={() => downloadCsv(team)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
            >
              Export Today&apos;s CSV
            </button>
          )}
        </div>

        {/* Toast Feedback Banners */}
        {message && (
          <div
            role="status"
            className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
          >
            <span>{message}</span>
            <button onClick={() => setMessage("")} className="text-xs font-semibold text-emerald-700 hover:underline">
              Dismiss
            </button>
          </div>
        )}
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
            {error}
          </div>
        )}

        {/* Personal Shift Strip (when `me` telemetry exists) */}
        {me && (
          <section className="rounded-xl border border-indigo-100 bg-white p-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-6">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">My Status</span>
                  <div className="mt-1">
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_META[me.status]?.badge || "bg-slate-100 text-slate-700"}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${STATUS_META[me.status]?.dot || "bg-slate-400"}`} />
                      {STATUS_META[me.status]?.label || me.status}
                    </span>
                  </div>
                </div>
                <div className="h-8 w-px bg-slate-200" />
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Worked Today</span>
                  <p className="mt-0.5 font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {duration(me.today_minutes)}
                  </p>
                </div>
                <div className="h-8 w-px bg-slate-200" />
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Desktop Agent</span>
                  <p className={`mt-0.5 text-sm font-semibold ${me.online ? "text-emerald-600" : "text-slate-500"}`}>
                    {me.online ? "● Connected" : "○ Offline"}
                  </p>
                </div>
              </div>

              {me.last_auto_reason && (
                <div className="rounded-lg bg-amber-50 px-3 py-1.5 text-xs text-amber-800 ring-1 ring-inset ring-amber-600/20">
                  Last auto clock-out: <span className="font-medium">{me.last_auto_reason}</span>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Admin / Manager Workspace */}
        {role !== "employee" && (
          <>
            {/* 4-Card Headline KPI Strip */}
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard
                label="Assigned Team"
                value={team.length}
                subtext="Total tracked members"
                pillText="Roster"
                pillClass="bg-slate-100 text-slate-600"
              />
              <KpiCard
                label="Clocked In Today"
                value={clockedInCount}
                subtext={team.length ? `${Math.round((clockedInCount / team.length) * 100)}% of assigned team` : "No team members"}
                accentColor="text-emerald-600"
                pillText="Present"
                pillClass="bg-emerald-50 text-emerald-700"
              />
              <KpiCard
                label="Pending Idle Checks"
                value={pendingCount}
                subtext={pendingCount > 0 ? "Requires break/meeting review" : "All checks cleared"}
                accentColor={pendingCount > 0 ? "text-amber-600" : "text-slate-900"}
                pillText={pendingCount > 0 ? "Action Needed" : "Clear"}
                pillClass={pendingCount > 0 ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600"}
              />
              <KpiCard
                label="Desktops Online"
                value={onlineCount}
                subtext={`${team.length - onlineCount} offline or away`}
                accentColor="text-indigo-600"
                pillText="Agent Active"
                pillClass="bg-indigo-50 text-indigo-700"
              />
            </section>

            {/* 8-Col / 4-Col Operational Split */}
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
              {/* Left 8 Cols: Team Roster & Quick Approvals */}
              <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs lg:col-span-8">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">Team Live Status & Approvals</h2>
                    <p className="text-xs text-slate-500">
                      Grant break or meeting exemptions to prevent false inactivity clock-outs.
                    </p>
                  </div>

                  {/* Search + Filter Pills */}
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search name or code…"
                      className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {/* Status Filter Tabs */}
                <div className="flex gap-1 border-b border-slate-200 bg-slate-50/70 px-5 py-2 text-xs">
                  {[
                    { id: "ALL", label: `All (${team.length})` },
                    { id: "PENDING", label: `Pending Check (${pendingCount})` },
                    { id: "ACTIVE", label: `Active (${count((p) => p.status === "ACTIVE" || p.status === "EXEMPT")})` },
                    { id: "OUT", label: `Clocked Out (${count((p) => p.status === "CLOCKED_OUT")})` },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setStatusFilter(tab.id)}
                      className={`cursor-pointer rounded-md px-2.5 py-1 font-medium transition ${
                        statusFilter === tab.id
                          ? "bg-white text-indigo-600 shadow-2xs ring-1 ring-slate-200"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {filteredTeam.length === 0 ? (
                  <div className="p-10 text-center text-sm text-slate-500">
                    {team.length === 0
                      ? "No employees are assigned to you yet."
                      : "No team members match your current filter."}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          <th className="px-5 py-3">Employee</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3">Worked</th>
                          <th className="px-5 py-3 text-right">Quick Exemptions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredTeam.map((p) => {
                          const meta = STATUS_META[p.status] || {
                            label: p.status,
                            badge: "bg-slate-100 text-slate-700",
                            dot: "bg-slate-400",
                          };
                          return (
                            <tr
                              key={p.id}
                              className={`transition hover:bg-slate-50/80 ${
                                p.status === "INACTIVE_PENDING" ? "bg-amber-50/30" : ""
                              }`}
                            >
                              <td className="px-5 py-3.5">
                                <div className="flex items-center gap-3">
                                  <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-700">
                                    {initials(p.name)}
                                    <span
                                      title={p.online ? "Agent Online" : "Agent Offline"}
                                      className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-white ${
                                        p.online ? "bg-emerald-500" : "bg-slate-300"
                                      }`}
                                    />
                                  </div>
                                  <div>
                                    <p className="font-semibold text-slate-900">{p.name}</p>
                                    <p className="font-mono text-xs text-slate-500">
                                      {p.code || `EMP-${p.id}`} · {p.online ? "Online" : "Offline"}
                                    </p>
                                  </div>
                                </div>
                              </td>

                              <td className="px-4 py-3.5">
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${meta.badge}`}
                                >
                                  <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                                  {meta.label}
                                </span>
                              </td>

                              <td className="px-4 py-3.5 font-mono text-xs font-semibold text-slate-700 tabular-nums">
                                {duration(p.today_minutes)}
                              </td>

                              <td className="px-5 py-3.5 text-right">
                                <div className="inline-flex flex-wrap justify-end gap-1.5">
                                  <button
                                    disabled={busyId !== null}
                                    onClick={() => approve(p, "BREAK", 15)}
                                    className="cursor-pointer rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:cursor-wait disabled:opacity-50"
                                  >
                                    {busyId === `${p.id}-BREAK` ? "Saving…" : "+15m Break"}
                                  </button>
                                  <button
                                    disabled={busyId !== null}
                                    onClick={() => approve(p, "MEETING", 60)}
                                    className="cursor-pointer rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:cursor-wait disabled:opacity-50"
                                  >
                                    {busyId === `${p.id}-MEETING` ? "Saving…" : "+1h Meeting"}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Right 4 Cols: Recent Automatic Clock-Outs */}
              <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">Auto Clock-Out Alerts</h2>
                    <p className="text-xs text-slate-500">Triggered by inactivity or lock rules</p>
                  </div>
                  <span className="rounded-full bg-rose-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-rose-700">
                    {alerts.length}
                  </span>
                </div>

                {alerts.length === 0 ? (
                  <div className="mt-4 rounded-lg border border-emerald-100 bg-emerald-50/60 p-4 text-center">
                    <p className="text-xs font-semibold text-emerald-800">No automatic clock-outs today</p>
                    <p className="mt-0.5 text-[11px] text-emerald-600">All active sessions are within policy limits.</p>
                  </div>
                ) : (
                  <ul className="mt-3 divide-y divide-slate-100">
                    {alerts.map((a) => (
                      <li key={a.id} className="py-3 first:pt-1 last:pb-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold text-slate-900">{a.name}</p>
                          <span className="shrink-0 font-mono text-[11px] text-slate-400">
                            {new Date(a.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </span>
                        </div>
                        <p className="mt-1 inline-block rounded bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700">
                          {a.reason}
                        </p>
                        {a.email && (
                          <p className="mt-1 truncate text-xs text-slate-500">
                            {a.email.toLowerCase()}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
