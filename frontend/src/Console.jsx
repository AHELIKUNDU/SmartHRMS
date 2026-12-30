import { useEffect, useState } from "react";
import { api } from "./services/api";

const ACTION_BADGES = {
  DELETE: "bg-rose-50 text-rose-700 ring-rose-600/20",
  REJECT: "bg-rose-50 text-rose-700 ring-rose-600/20",
  APPROVE: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  CREATE: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
  UPDATE: "bg-amber-50 text-amber-700 ring-amber-600/20",
};

function getActionBadge(action = "") {
  const upper = action.toUpperCase();
  const key = Object.keys(ACTION_BADGES).find((k) => upper.includes(k));
  return key ? ACTION_BADGES[key] : "bg-slate-100 text-slate-700 ring-slate-500/20";
}

export default function Console({ onApprovals }) {
  const [data, setData] = useState(null);
  const [message, setMessage] = useState("");
  const [auditSearch, setAuditSearch] = useState("");

  useEffect(() => {
    const load = () =>
      api("/orbit/overview")
        .then((res) => {
          setData(res);
          setMessage("");
        })
        .catch((e) => setMessage(e.message));
    load();
    const timer = setInterval(load, 20000);
    return () => clearInterval(timer);
  }, []);

  if (!data) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
        {message || "Loading executive overview…"}
      </div>
    );
  }

  const headcount = Number(data.headcount || 0);
  const present = Number(data.present || 0);
  const late = Number(data.late || 0);
  const notIn = Number(data.not_in || 0);
  const onLeave = Number(data.on_leave || 0);
  const pending = Number(data.pending || 0);
  const alerts = data.alerts || [];
  const audit = data.audit || [];

  const totalChecked = present + onLeave;
  const attendancePct = headcount > 0 ? Math.round((totalChecked / headcount) * 100) : 0;

  const denom = Math.max(headcount, present + late + onLeave + notIn, 1);
  const presentPct = Math.round((present / denom) * 100);
  const latePct = Math.round((late / denom) * 100);
  const leavePct = Math.round((onLeave / denom) * 100);

  const filteredAudit = audit.filter(
    (a) =>
      !auditSearch.trim() ||
      a.who?.toLowerCase().includes(auditSearch.toLowerCase()) ||
      a.action?.toLowerCase().includes(auditSearch.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* 4-Card Headline KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:border-slate-300">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Active Headcount
            </span>
            <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
              Total Staff
            </span>
          </div>
          <p className="mt-2 font-mono text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
            {headcount}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            <span className="font-semibold text-sky-600">{onLeave} on leave</span> ·{" "}
            <span className="font-semibold text-slate-700">{notIn} not in yet</span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:border-slate-300">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Present Today
            </span>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-700">
              {attendancePct}%
            </span>
          </div>
          <p className="mt-2 font-mono text-3xl font-bold tracking-tight text-emerald-600 tabular-nums">
            {present}
            <span className="ml-1.5 text-sm font-normal text-slate-400">/ {headcount}</span>
          </p>
          <div className="mt-3 flex h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div style={{ width: `${presentPct}%` }} className="bg-emerald-500" title={`Present: ${present}`} />
            <div style={{ width: `${latePct}%` }} className="bg-amber-400" title={`Late: ${late}`} />
            <div style={{ width: `${leavePct}%` }} className="bg-sky-400" title={`On leave: ${onLeave}`} />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:border-slate-300">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Late &amp; Away
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                late > 0 ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600"
              }`}
            >
              {late > 0 ? "Watchlist" : "On Time"}
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-4">
            <div>
              <span className="font-mono text-3xl font-bold text-amber-600 tabular-nums">{late}</span>
              <span className="ml-1 text-xs text-slate-500">late</span>
            </div>
            <div className="h-5 w-px bg-slate-200" />
            <div>
              <span className="font-mono text-2xl font-bold text-rose-600 tabular-nums">{notIn}</span>
              <span className="ml-1 text-xs text-slate-500">not in</span>
            </div>
          </div>
          <p className="mt-2 text-xs text-slate-500">Tracked against shift grace rules</p>
        </div>

        <div
          className={`rounded-xl border p-5 shadow-2xs transition ${
            pending > 0
              ? "border-amber-300 bg-amber-50/30 hover:border-amber-400"
              : "border-slate-200 bg-white hover:border-slate-300"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Pending Approvals
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                pending > 0 ? "bg-amber-100 text-amber-800" : "bg-emerald-50 text-emerald-700"
              }`}
            >
              {pending > 0 ? "Action Needed" : "All Clear"}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between">
            <p className="font-mono text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
              {pending}
            </p>
            {pending > 0 && (
              <button
                onClick={onApprovals}
                className="cursor-pointer rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-indigo-700"
              >
                Review →
              </button>
            )}
          </div>
          <p className="mt-2 text-xs text-slate-500">Leave &amp; regularization inbox</p>
        </div>
      </div>

      {/* 8-Col / 4-Col Operational Split */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Governance &amp; Audit Trail</h3>
              <p className="text-xs text-slate-500">Immutable log of administrative changes</p>
            </div>
            <input
              type="text"
              value={auditSearch}
              onChange={(e) => setAuditSearch(e.target.value)}
              placeholder="Filter by user or action…"
              className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="w-44 px-5 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAudit.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-5 py-8 text-center text-xs text-slate-500">
                      No matching audit events found.
                    </td>
                  </tr>
                ) : (
                  filteredAudit.map((a) => (
                    <tr key={a.id} className="transition hover:bg-slate-50/80">
                      <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-slate-500 tabular-nums">
                        {new Date(a.at).toLocaleString([], {
                          day: "2-digit",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-800">{a.who}</td>
                      <td className="px-5 py-3 text-right">
                        <span
                          className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold uppercase ring-1 ring-inset ${getActionBadge(
                            a.action
                          )}`}
                        >
                          {a.action.replaceAll("_", " ")}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Exception Alerts</h3>
              <p className="text-xs text-slate-500">Compliance &amp; attendance flags</p>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold ${
                alerts.length > 0 ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"
              }`}
            >
              {alerts.length}
            </span>
          </div>

          {alerts.length === 0 ? (
            <div className="mt-4 rounded-lg border border-emerald-100 bg-emerald-50/60 p-4 text-center">
              <p className="text-xs font-semibold text-emerald-800">All systems nominal</p>
              <p className="mt-0.5 text-[11px] text-emerald-600">
                No attendance anomalies or policy violations need attention.
              </p>
            </div>
          ) : (
            <ul className="mt-3 space-y-2">
              {alerts.map((a, i) => (
                <li
                  key={i}
                  className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
                    a.level === "rose"
                      ? "border-rose-200 bg-rose-50 text-rose-800"
                      : "border-amber-200 bg-amber-50 text-amber-800"
                  }`}
                >
                  {a.text}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
