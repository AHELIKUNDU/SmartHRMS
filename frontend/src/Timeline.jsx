const START = 9 * 60 + 30;
const END = 18 * 60 + 30;
const BREAKS = [
  { name: "Morning break", from: 10 * 60 + 30, to: 10 * 60 + 45 },
  { name: "Lunch", from: 13 * 60 + 30, to: 14 * 60 },
  { name: "Evening break", from: 17 * 60 + 30, to: 17 * 60 + 45 },
];
const TARGET = END - START - BREAKS.reduce((sum, b) => sum + b.to - b.from, 0);

const minutes = (d) => d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
const overlap = (a, b, c, d) => Math.max(0, Math.min(b, d) - Math.max(a, c));
const left = (m) => `${(Math.min(Math.max(m, START), END) - START) / (END - START) * 100}%`;
const width = (a, b) => `${overlap(a, b, START, END) / (END - START) * 100}%`;
const clock = (m) => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, "0")}`;
const hm = (m) => `${Math.floor(m / 60)}h ${Math.floor(m % 60)}m`;

export default function Timeline({ sessions, now }) {
  const today = now.toDateString();
  const worked = sessions
    .filter((s) => new Date(s.clock_in).toDateString() === today)
    .map((s) => [minutes(new Date(s.clock_in)), minutes(s.clock_out ? new Date(s.clock_out) : now)]);
  const effective = worked.reduce(
    (sum, [a, b]) => sum + Math.max(0, b - a - BREAKS.reduce((t, x) => t + overlap(a, b, x.from, x.to), 0)), 0);
  const current = BREAKS.find((b) => minutes(now) >= b.from && minutes(now) < b.to);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap justify-between gap-2">
        <h3 className="font-semibold">Effective hours: <span className="num">{hm(effective)}</span> of {hm(TARGET)}</h3>
        <p className="text-sm text-slate-500">
          {current ? `${current.name} until ${clock(current.to)}` : `${hm(Math.max(0, TARGET - effective))} left`}
        </p>
      </div>
      <div className="relative mt-3 h-6 overflow-hidden rounded-lg bg-slate-100" role="img"
        aria-label={`Today: ${hm(effective)} effective of ${hm(TARGET)}`}>
        {worked.map(([a, b], i) => (
          <span key={i} className="absolute inset-y-0 bg-emerald-500" style={{ left: left(a), width: width(a, b) }} />
        ))}
        {BREAKS.map((x) => (
          <span key={x.name} title={x.name} className="absolute inset-y-0 bg-amber-300" style={{ left: left(x.from), width: width(x.from, x.to) }} />
        ))}
        <span className="absolute inset-y-0 w-0.5 bg-slate-900" style={{ left: left(minutes(now)) }} />
      </div>
      <div className="num mt-1 flex justify-between text-xs text-slate-500"><span>9:30 AM</span><span>6:30 PM</span></div>
      <ul className="mt-2 flex flex-wrap gap-x-4 text-sm">
        {BREAKS.map((b) => <li key={b.name}>{b.name} <span className="num">{clock(b.from)}–{clock(b.to)}</span></li>)}
      </ul>
    </div>
  );
}
