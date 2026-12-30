import { useMemo } from "react";
import { getDayShiftConfig } from "./shiftSchedule.js";

const pad = (n) => String(n).padStart(2, "0");
const toDateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fmtTime = (iso) =>
  iso ? new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "–";
const fmtDur = (mins = 0) => `${Math.floor(mins / 60)}h ${mins % 60}m`;

export default function AttendanceLog30({
  sessions = [],
  holidays = [],
  leaveDays = [],
  marks = [],
  title = "Last 30 Days Attendance Log",
  onRegularize,
}) {
  const rows = useMemo(() => {
    const byDay = new Map();
    sessions.forEach((s) => {
      const k = toDateKey(new Date(s.clock_in));
      if (!byDay.has(k)) byDay.set(k, []);
      byDay.get(k).push(s);
    });

    const holidayMap = new Map(holidays.map((h) => [h.date, h.name]));
    const leaveSet = new Set(leaveDays);
    const markMap = new Map(marks.map((m) => [m.date, m.what]));

    const list = [];
    const now = new Date();

    for (let i = 0; i < 30; i++) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const dateStr = toDateKey(d);
      const shiftCfg = getDayShiftConfig(d);
      const daySessions = (byDay.get(dateStr) || []).sort(
        (a, b) => new Date(a.clock_in) - new Date(b.clock_in)
      );

      let grossMins = 0;
      let breakMins = 0;

      daySessions.forEach((s, idx) => {
        const start = new Date(s.clock_in);
        const end = s.clock_out ? new Date(s.clock_out) : i === 0 ? now : start;
        grossMins += Math.max(0, Math.round((end - start) / 60000));
        breakMins += Number(s.break_minutes || 0);

        if (idx > 0 && daySessions[idx - 1].clock_out) {
          const gap = Math.round(
            (start - new Date(daySessions[idx - 1].clock_out)) / 60000
          );
          if (gap > 0 && gap < 240) breakMins += gap;
        }
      });

      if (daySessions.length === 1 && breakMins === 0 && shiftCfg.isWorkingDay) {
        const minWorkedForBreak = shiftCfg.isHalfDaySat ? 180 : 360;
        if (grossMins > minWorkedForBreak) {
          breakMins = shiftCfg.breakMins;
        }
      }

      const effectiveMins = Math.max(0, grossMins - breakMins);
      const firstIn = daySessions[0]?.clock_in || null;
      const lastOut = daySessions.at(-1)?.clock_out || (daySessions.length && i === 0 ? "ACTIVE" : null);

      let arrival = "Absent";
      let arrivalTone = "bg-rose-50 text-rose-700 ring-rose-600/20";

      if (holidayMap.has(dateStr)) {
        arrival = `Holiday · ${holidayMap.get(dateStr)}`;
        arrivalTone = "bg-sky-50 text-sky-700 ring-sky-600/20";
      } else if (leaveSet.has(dateStr)) {
        arrival = "On Leave";
        arrivalTone = "bg-sky-50 text-sky-700 ring-sky-600/20";
      } else if (daySessions.length > 0) {
        if (markMap.has(dateStr)) {
          arrival = markMap.get(dateStr);
          arrivalTone = "bg-amber-50 text-amber-800 ring-amber-600/20";
        } else if (shiftCfg.isWorkingDay) {
          const firstDt = new Date(firstIn);
          const minsFromMidnight = firstDt.getHours() * 60 + firstDt.getMinutes();
          const lateCutoff = shiftCfg.startMins + shiftCfg.graceMins;
          const lateBy = minsFromMidnight - lateCutoff;
          if (lateBy > 0) {
            arrival = `Late (${lateBy}m)`;
            arrivalTone = "bg-amber-50 text-amber-800 ring-amber-600/20";
          } else {
            arrival = shiftCfg.isHalfDaySat ? "On Time (Half-Day)" : "On Time";
            arrivalTone = "bg-emerald-50 text-emerald-700 ring-emerald-600/20";
          }
        } else {
          arrival = "Extra / Off-Day Work";
          arrivalTone = "bg-indigo-50 text-indigo-700 ring-indigo-600/20";
        }
      } else if (shiftCfg.isOff) {
        arrival = shiftCfg.label;
        arrivalTone = "bg-slate-100 text-slate-600 ring-slate-500/20";
      }

      const spanMins = shiftCfg.isWorkingDay ? shiftCfg.endMins - shiftCfg.startMins : 540;

      list.push({
        dateStr,
        label: d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", weekday: "short" }),
        isHalfDaySat: shiftCfg.isHalfDaySat,
        spanMins,
        effectiveMins,
        breakMins,
        grossMins,
        arrival,
        arrivalTone,
        firstIn,
        lastOut,
        canRegularize:
          daySessions.length === 0 &&
          shiftCfg.isWorkingDay &&
          !holidayMap.has(dateStr) &&
          !leaveSet.has(dateStr) &&
          i > 0,
      });
    }
    return list;
  }, [sessions, holidays, leaveDays, marks]);

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900">{title}</h3>
          <p className="text-xs text-slate-500">
            Mon–Fri: 09:30–18:30 (1h break) · 2nd &amp; 4th Sat: 10:00–15:00 (30m break) · 1st &amp; 3rd Sat: Weekly Off
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-slate-500">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-xs" style={{ backgroundColor: "var(--accent, #4338ca)" }} />
            Effective
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-xs bg-amber-400" />
            Break
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="px-4 py-3">Date</th>
              <th className="w-44 px-4 py-3">Attendance Visual</th>
              <th className="px-4 py-3">Effective Hrs</th>
              <th className="px-4 py-3">Break Taken</th>
              <th className="px-4 py-3">Gross Hrs</th>
              <th className="px-4 py-3">Arrival</th>
              <th className="px-4 py-3 text-right">Log</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => {
              const effPct = Math.min(100, Math.round((r.effectiveMins / r.spanMins) * 100));
              const brkPct = Math.min(100 - effPct, Math.round((r.breakMins / r.spanMins) * 100));
              return (
                <tr key={r.dateStr} className="transition hover:bg-slate-50/80">
                  <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-800">
                    {r.label}
                    {r.isHalfDaySat && (
                      <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                        Half-Day
                      </span>
                    )}
                  </td>

                  <td className="px-4 py-3">
                    <div className="flex h-2 w-36 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        style={{ width: `${effPct}%`, backgroundColor: "var(--accent, #4338ca)" }}
                        title={`Effective: ${fmtDur(r.effectiveMins)}`}
                      />
                      <div
                        style={{ width: `${brkPct}%` }}
                        className="bg-amber-400"
                        title={`Break: ${fmtDur(r.breakMins)}`}
                      />
                    </div>
                  </td>

                  <td className="num whitespace-nowrap px-4 py-3 font-semibold text-slate-900">
                    {r.grossMins > 0 ? fmtDur(r.effectiveMins) : "–"}
                  </td>

                  <td className="num whitespace-nowrap px-4 py-3 text-slate-600">
                    {r.breakMins > 0 ? fmtDur(r.breakMins) : "–"}
                  </td>

                  <td className="num whitespace-nowrap px-4 py-3 text-slate-600">
                    {r.grossMins > 0 ? fmtDur(r.grossMins) : "–"}
                  </td>

                  <td className="whitespace-nowrap px-4 py-3">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${r.arrivalTone}`}
                    >
                      {r.arrival}
                    </span>
                  </td>

                  <td className="num whitespace-nowrap px-4 py-3 text-right text-slate-600">
                    {r.firstIn ? (
                      <span>
                        {fmtTime(r.firstIn)} →{" "}
                        {r.lastOut === "ACTIVE" ? (
                          <strong className="text-emerald-600">Now</strong>
                        ) : (
                          fmtTime(r.lastOut)
                        )}
                      </span>
                    ) : r.canRegularize && onRegularize ? (
                      <button
                        onClick={onRegularize}
                        className="accent-text font-sans text-xs font-semibold hover:underline"
                      >
                        Regularize
                      </button>
                    ) : (
                      "–"
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
