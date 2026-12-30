import { getDayShiftConfig } from "./shiftSchedule.js";

const hm = (m = 0) => `${Math.floor(m / 60)}h ${m % 60}m`;

export default function Timeline({ sessions = [], now = new Date() }) {
  const cfg = getDayShiftConfig(now);
  const todayStr = now.toDateString();
  const todaysSessions = sessions.filter(
    (s) => new Date(s.clock_in).toDateString() === todayStr
  );

  let workedMinutes = 0;
  todaysSessions.forEach((s) => {
    const startDt = new Date(s.clock_in);
    const endDt = s.clock_out ? new Date(s.clock_out) : now;
    workedMinutes += Math.max(0, Math.round((endDt - startDt) / 60000));
  });

  if (cfg.isOff) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs shadow-2xs">
        <span className="font-semibold text-slate-800">{cfg.label}</span>
        <span className="rounded-md bg-slate-100 px-2.5 py-0.5 font-medium text-slate-600">
          {workedMinutes > 0 ? `Overtime logged: ${hm(workedMinutes)}` : "No shift scheduled today"}
        </span>
      </div>
    );
  }

  const totalSpan = Math.max(1, cfg.endMins - cfg.startMins);
  const pct = (mins) =>
    Math.max(0, Math.min(100, ((mins - cfg.startMins) / totalSpan) * 100));

  const workSegments = todaysSessions.map((s) => {
    const startDt = new Date(s.clock_in);
    const endDt = s.clock_out ? new Date(s.clock_out) : now;
    const startMin = startDt.getHours() * 60 + startDt.getMinutes();
    const endMin = endDt.getHours() * 60 + endDt.getMinutes();
    const left = pct(startMin);
    const width = Math.max(0.8, pct(endMin) - left);
    return { id: s.id || s.clock_in, left, width };
  });

  const remaining = Math.max(0, cfg.targetEffectiveMins - workedMinutes);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-800">Effective hours:</span>
          <span className="num font-bold text-slate-900">
            {hm(workedMinutes)}{" "}
            <span className="font-normal text-slate-500">of {cfg.targetText}</span>
          </span>
          {cfg.isHalfDaySat && (
            <span className="accent-soft rounded-md px-2 py-0.5 text-[11px] font-semibold">
              {cfg.shortLabel}
            </span>
          )}
        </div>
        <span className="num font-medium text-slate-500">
          {remaining > 0 ? `${hm(remaining)} left` : "Target met"}
        </span>
      </div>

      {/* Slim 8px Progress & Break Track */}
      <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
        {workSegments.map((seg) => (
          <div
            key={seg.id}
            style={{
              left: `${seg.left}%`,
              width: `${seg.width}%`,
              backgroundColor: "var(--accent, #4338ca)",
            }}
            className="absolute inset-y-0 rounded-full transition-all duration-300"
          />
        ))}

        {cfg.breaks.map((b) => {
          const left = pct(b.start);
          const width = pct(b.end) - left;
          return (
            <div
              key={b.label}
              title={b.label}
              style={{ left: `${left}%`, width: `${width}%` }}
              className="absolute inset-y-0 bg-amber-400"
            />
          );
        })}
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <span className="num">{cfg.startLabel}</span>
        <div className="flex flex-wrap items-center gap-3">
          {cfg.breaks.map((b) => (
            <span key={b.label} className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-xs bg-amber-400" />
              {b.label}
            </span>
          ))}
        </div>
        <span className="num">{cfg.endLabel}</span>
      </div>
    </div>
  );
}
