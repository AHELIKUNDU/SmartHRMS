import { useEffect, useState } from "react";
import { api } from "./services/api";
import BreakCard from "./BreakCard.jsx";
import Console from "./Console.jsx";
import Directory from "./Directory.jsx";
import { useThemeMode } from "./useThemeMode.js";
import "./orbit.css";

const THEMES = {
  Default: { match: null, colors: ["#4338ca", "#7c3aed"], icon: "🪐", greet: "Have a great day" },
  "New Year": { match: /new year/i, colors: ["#0f172a", "#1e293b"], icon: "🎆", greet: "Happy New Year" },
  Republic: { match: /republic|independence/i, colors: ["#c2410c", "#15803d"], icon: "🇮🇳", greet: "Jai Hind" },
  Holi: { match: /holi\b|dol/i, colors: ["#db2777", "#0891b2"], icon: "🎨", greet: "Happy Holi" },
  Eid: { match: /eid/i, colors: ["#065f46", "#0f766e"], icon: "🌙", greet: "Eid Mubarak" },
  "Durga Puja": { match: /durga|puja|dussehra|navami|dashami/i, colors: ["#b91c1c", "#ea580c"], icon: "🌺", greet: "Happy Durga Puja" },
  Diwali: { match: /diwali|deepavali|kali/i, colors: ["#7c2d12", "#d97706"], icon: "🪔", greet: "Happy Diwali" },
  Christmas: { match: /christmas/i, colors: ["#14532d", "#b91c1c"], icon: "🎄", greet: "Merry Christmas" },
};

const COLOURS = {
  Slate: ["#0f172a", "#1e293b"],
  Indigo: ["#312e81", "#4338ca"],
  Blue: ["#1e3a8a", "#1d4ed8"],
  Teal: ["#134e4a", "#0f766e"],
  Green: ["#14532d", "#15803d"],
  Red: ["#7f1d1d", "#b91c1c"],
  Orange: ["#7c2d12", "#c2410c"],
  Pink: ["#831843", "#be185d"],
  Purple: ["#581c87", "#7e22ce"],
  Black: ["#09090b", "#27272a"],
};

const savedColour = () => {
  try {
    const value = localStorage.getItem("orbit-colour");
    return COLOURS[value] || value === "Auto" ? value : "Slate";
  } catch {
    return "Slate";
  }
};

function festival(holidays, today) {
  const near = holidays.find((h) => {
    const gap = (new Date(h.date) - new Date(today)) / 86400000;
    return gap <= 5 && gap >= -2;
  });
  const hit = near && Object.entries(THEMES).find(([, t]) => t.match?.test(near.name));
  if (hit) return hit[0];
  const day = today.slice(5);
  return day >= "12-28" || day <= "01-03" ? "New Year" : "Default";
}

const hm = (m = 0) => `${Math.floor(m / 60)}h ${m % 60}m`;
const time = (v) => (v ? new Date(v).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "–");
const key = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const show = (d) =>
  new Date(`${d}T00:00`).toLocaleDateString([], { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const daysAway = (target, today) => {
  const diff = Math.round((new Date(`${target}T00:00`) - new Date(`${today}T00:00`)) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  return `In ${diff}d`;
};

const card = "rounded-xl border border-slate-200 bg-white p-5 shadow-2xs";

export default function Orbit({ user }) {
  const [mode, setMode] = useThemeMode();
  const [open, setOpen] = useState(true);
  const [page, setPage] = useState("Home");
  const [home, setHome] = useState(null);
  const [hours, setHours] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [month, setMonth] = useState(new Date());
  const [picked, setPicked] = useState(savedColour);
  const [tabs, setTabs] = useState([]);
  const [message, setMessage] = useState("");
  const [report, setReport] = useState([]);

  async function load() {
    try {
      const data = await api("/orbit/home");
      setHome(data);
      if (data.has_profile) {
        setHours(await api("/me/summary"));
        setSessions(await api("/attendance/me"));
      }
    } catch (e) {
      setMessage(e.message);
    }
  }

  useEffect(() => {
    if (!open) return;
    load();
    setTabs(
      [...document.querySelectorAll("nav button")]
        .map((b) => b.textContent.trim())
        .filter((t) => !/dashboard/i.test(t))
    );
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [open]);

  useEffect(() => {
    if (picked !== "Auto" && COLOURS[picked]) {
      document.documentElement.style.setProperty("--accent", picked === "Slate" ? "#4f46e5" : COLOURS[picked][1]);
    }
  }, [picked]);

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-5 right-5 z-50 cursor-pointer rounded-full bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-indigo-700"
      >
        🪐 Open My Orbit
      </button>
    );
  }

  if (!home) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-50 p-8 text-sm font-medium text-slate-600">
        {message || "Loading your workspace…"}
      </div>
    );
  }

  const seasonal = THEMES[festival(home.holidays, home.today)];
  const theme = picked === "Auto" ? seasonal : { ...seasonal, colors: COLOURS[picked] };
  const sidebarGradient = `linear-gradient(180deg, ${theme.colors[0]}, ${theme.colors[1]})`;
  const accentHex = picked === "Slate" ? "#4f46e5" : theme.colors[1];
  const isAdmin = ["super_admin", "hr_admin"].includes(user.role);
  const clockedIn = hours?.clocked_in;
  const today = hours?.days?.at(-1);
  const upcoming = home.holidays.filter((h) => h.date >= home.today);
  const displayName = home.name ? home.name.charAt(0).toUpperCase() + home.name.slice(1) : "Admin";

  async function punch() {
    if (clockedIn && !window.confirm("End your work session?")) return;
    setMessage("");
    try {
      await api(`/attendance/${clockedIn ? "clock-out" : "clock-in"}`, { method: "POST" });
    } catch (e) {
      setMessage(e.message);
    }
    load();
  }

  function goTo(name) {
    const tab = [...document.querySelectorAll("nav button")].find(
      (b) => b.textContent.trim().toLowerCase() === name.toLowerCase()
    );
    if (!tab) return setMessage(`There is no ${name} screen for your login`);
    setOpen(false);
    tab.click();
    setTimeout(() => tab.scrollIntoView(), 100);
  }

  const PrimaryBtn = ({ onClick, children, variant = "primary" }) => (
    <button
      onClick={onClick}
      style={variant === "primary" ? { background: accentHex } : undefined}
      className={
        variant === "primary"
          ? "cursor-pointer rounded-lg px-4 py-2 text-xs font-semibold text-white shadow-2xs transition hover:opacity-95"
          : "cursor-pointer rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
      }
    >
      {children}
    </button>
  );

  const actions = home.has_profile && (
    <div className={card}>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-900">Quick Actions</h3>
        <span className="text-xs text-slate-400">Self-Service</span>
      </div>
      <div className="flex flex-wrap gap-2.5">
        <PrimaryBtn onClick={punch}>{clockedIn ? "Clock Out" : "Clock In"}</PrimaryBtn>
        <PrimaryBtn variant="secondary" onClick={() => goTo("leave")}>
          Apply Leave
        </PrimaryBtn>
        <PrimaryBtn variant="secondary" onClick={() => goTo("requests")}>
          Correction / Meeting
        </PrimaryBtn>
        <PrimaryBtn variant="secondary" onClick={() => setPage("Effective hours")}>
          My Hours
        </PrimaryBtn>
        <PrimaryBtn variant="secondary" onClick={() => setPage("Calendar")}>
          Calendar
        </PrimaryBtn>
      </div>
    </div>
  );

  const balances = home.has_profile && (
    <div className="grid gap-4 sm:grid-cols-3">
      {home.balances.map((b) => (
        <div key={b.type} className={card}>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{b.type} Leave</p>
          <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">{b.left}</p>
          <p className="mt-1 text-xs text-slate-500">
            {b.used} used of {b.total} days
          </p>
        </div>
      ))}
    </div>
  );

  const holidaysCard = (list) => (
    <div className={card}>
      <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Upcoming Holidays</h3>
          <p className="text-xs text-slate-500">Official company calendar</p>
        </div>
        {isAdmin && (
          <button
            onClick={() => goTo("leave")}
            className="cursor-pointer text-xs font-semibold text-indigo-600 hover:underline"
          >
            + Manage
          </button>
        )}
      </div>

      {list.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4 text-center">
          <p className="text-xs font-medium text-slate-600">No upcoming holidays scheduled</p>
          <p className="mt-0.5 text-[11px] text-slate-400">HR can add regional holidays on the Leave screen.</p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {list.map((h) => (
            <li key={h.date + h.name} className="flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-1">
              <div>
                <p className="text-sm font-semibold text-slate-800">{h.name}</p>
                <p className="text-xs text-slate-500">{show(h.date)}</p>
              </div>
              <span className="shrink-0 rounded-full bg-sky-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-sky-700 ring-1 ring-inset ring-sky-600/20">
                {daysAway(h.date, home.today)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  function table(head, rows) {
    return (
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {head.map((h) => (
                  <th key={h} className="px-5 py-3">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={head.length} className="px-5 py-8 text-center text-xs text-slate-500">
                    No records found.
                  </td>
                </tr>
              ) : (
                rows.map((r, i) => (
                  <tr key={i} className="transition hover:bg-slate-50/80">
                    {r.map((c, j) => (
                      <td key={j} className="px-5 py-3 text-slate-700">
                        {c}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  function calendar() {
    const year = month.getFullYear(),
      m = month.getMonth();
    const blanks = new Date(year, m, 1).getDay();
    const count = new Date(year, m + 1, 0).getDate();
    const worked = new Set(sessions.map((s) => key(new Date(s.clock_in))));
    const move = (n) => setMonth(new Date(year, m + n, 1));
    return (
      <div className={card}>
        <div className="mb-4 flex items-center justify-between">
          <button
            onClick={() => move(-1)}
            aria-label="Previous month"
            className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            ◀ Prev
          </button>
          <h3 className="text-base font-bold text-slate-900">
            {month.toLocaleDateString([], { month: "long", year: "numeric" })}
          </h3>
          <button
            onClick={() => move(1)}
            aria-label="Next month"
            className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Next ▶
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1.5 text-center text-xs">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <div key={d} className="py-1 font-semibold uppercase tracking-wider text-slate-400">
              {d}
            </div>
          ))}
          {Array.from({ length: blanks }, (_, i) => (
            <span key={`b${i}`} />
          ))}
          {Array.from({ length: count }, (_, i) => {
            const id = key(new Date(year, m, i + 1));
            const holiday = home.holidays.find((h) => h.date === id);
            const late = home.marks?.some((e) => e.date === id);
            const weekend = [0, 6].includes(new Date(year, m, i + 1).getDay());
            const firstSeen = sessions.length ? key(new Date(sessions.at(-1).clock_in)) : home.today;
            const onLeave = home.leave_days.includes(id);
            const absent =
              home.has_profile && !holiday && !onLeave && !weekend && !worked.has(id) && id >= firstSeen && id < home.today;
            const colour =
              holiday || onLeave
                ? "bg-sky-100 text-sky-900 ring-1 ring-sky-200"
                : late
                ? "bg-amber-100 text-amber-900 ring-1 ring-amber-200"
                : worked.has(id)
                ? "bg-emerald-100 text-emerald-900 ring-1 ring-emerald-200"
                : absent
                ? "bg-rose-100 text-rose-900 ring-1 ring-rose-200"
                : "bg-slate-50 text-slate-600";
            return (
              <div
                key={id}
                title={late || absent ? "Click to request a correction" : holiday?.name}
                onClick={late || absent ? () => goTo("requests") : undefined}
                className={`min-h-16 rounded-lg p-1.5 text-left font-mono transition ${colour} ${
                  late || absent ? "cursor-pointer hover:opacity-85" : ""
                } ${id === home.today ? "ring-2 ring-indigo-600" : ""}`}
              >
                <span className="font-semibold">{i + 1}</span>
                {holiday && <p className="mt-1 truncate font-sans text-[10px] font-medium">{holiday.name}</p>}
              </div>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap gap-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
          <span className="flex items-center gap-1.5">
            <i className="h-2.5 w-2.5 rounded-xs bg-emerald-400" /> Present
          </span>
          <span className="flex items-center gap-1.5">
            <i className="h-2.5 w-2.5 rounded-xs bg-amber-400" /> Late / Early exit
          </span>
          <span className="flex items-center gap-1.5">
            <i className="h-2.5 w-2.5 rounded-xs bg-rose-400" /> Absent
          </span>
          <span className="flex items-center gap-1.5">
            <i className="h-2.5 w-2.5 rounded-xs bg-sky-400" /> Leave / Holiday
          </span>
        </div>
      </div>
    );
  }

  const hoursCards = today && (
    <div className="grid gap-4 sm:grid-cols-3">
      {[
        ["Effective Today", hm(today.effective_minutes)],
        ["Gross Today", hm(today.gross_minutes)],
        ["First Clock-In", time(today.first_in)],
      ].map(([l, v]) => (
        <div key={l} className={card}>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{l}</p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">{v}</p>
        </div>
      ))}
    </div>
  );

  const rules = (
    <div className={card}>
      <h3 className="mb-3 text-sm font-bold text-slate-900">Attendance &amp; Leave Policy Rules</h3>
      <ul className="list-disc space-y-2 pl-5 text-sm text-slate-600">
        <li>
          Standard shift is <strong>9:30 AM to 6:30 PM</strong>. Up to 15 minutes grace is allowed 3 times per month.
        </li>
        <li>
          Every <strong>3rd late mark</strong> deducts 0.5 day from Casual Leave, then Earned Leave, otherwise Loss of Pay (LOP).
        </li>
        <li>Arriving more than 2 hours late without an approved meeting counts as a half-day.</li>
        <li>Leaving more than 30 minutes early counts as a late mark.</li>
        <li>
          <strong>Sandwich rule:</strong> Weekends and public holidays between two leave days count as leave.
        </li>
      </ul>
    </div>
  );

  const policyPage = home.has_profile && (
    <div className="space-y-4">
      {home.unpaid_days > 0 && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
          Loss of pay this year: {home.unpaid_days} day(s)
        </div>
      )}
      {table(
        ["Date", "Event", "Deducted (days)"],
        home.marks.map((e) => [show(e.date), e.what, e.deduct || "–"])
      )}
    </div>
  );

  function openReport() {
    setPage("Policy report");
    api("/orbit/policy-report")
      .then(setReport)
      .catch((e) => setMessage(e.message));
  }

  const pages = {
    "Rules and late marks": (
      <div className="space-y-4">
        {policyPage}
        {rules}
      </div>
    ),
    Directory: <Directory />,
    "Policy report": table(
      ["Employee", "Late Marks", "Half-Days", "Deducted", "Loss of Pay"],
      report.map((r) => [r.name, r.late_marks, r.half_days, r.deducted, r.unpaid])
    ),
    Home: isAdmin ? (
      <div className="space-y-6">
        <Console onApprovals={() => goTo("requests")} />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">{holidaysCard(upcoming.slice(0, 5))}</div>
          <div className="lg:col-span-5">
            <div className={card}>
              <h3 className="text-sm font-bold text-slate-900">Admin Shortcuts</h3>
              <p className="mt-0.5 text-xs text-slate-500">Jump straight to core HR workflows</p>
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <PrimaryBtn variant="secondary" onClick={() => goTo("employees")}>
                  + Manage Employees
                </PrimaryBtn>
                <PrimaryBtn variant="secondary" onClick={() => goTo("requests")}>
                  Review Approvals
                </PrimaryBtn>
                <PrimaryBtn variant="secondary" onClick={() => goTo("leave")}>
                  Leave &amp; Holidays
                </PrimaryBtn>
                <PrimaryBtn variant="secondary" onClick={openReport}>
                  Late &amp; LOP Report
                </PrimaryBtn>
              </div>
            </div>
          </div>
        </div>
      </div>
    ) : (
      <div className="space-y-5">
        {actions}
        {home.has_profile && <BreakCard />}
        {balances}
        {holidaysCard(upcoming.slice(0, 6))}
      </div>
    ),
    Attendance: (
      <div className="space-y-4">
        {actions}
        <BreakCard />
        {table(
          ["Date", "Clock In", "Clock Out", "Note"],
          sessions.map((s) => [
            new Date(s.clock_in).toLocaleDateString(),
            time(s.clock_in),
            s.clock_out ? time(s.clock_out) : "Active now",
            s.reason?.replaceAll("_", " ").toLowerCase() || "–",
          ])
        )}
      </div>
    ),
    Leave: (
      <div className="space-y-4">
        {balances}
        <div>
          <PrimaryBtn onClick={() => goTo("leave")}>Apply or Check Leave</PrimaryBtn>
        </div>
        {holidaysCard(home.holidays)}
      </div>
    ),
    "Effective hours": (
      <div className="space-y-4">
        {hoursCards}
        {hours &&
          table(
            ["Day", "First In", "Last Out", "Gross", "Effective"],
            [...hours.days]
              .reverse()
              .map((d) => [d.day, time(d.first_in), time(d.last_out), hm(d.gross_minutes), hm(d.effective_minutes)])
          )}
      </div>
    ),
    Actions: (
      <div className="space-y-4">
        {actions}
        {home.has_profile && <BreakCard />}
      </div>
    ),
    Calendar: calendar(),
  };

  const mine = home.has_profile
    ? ["Attendance", "Leave", "Effective hours", "Actions", "Calendar", "Rules and late marks"]
    : ["Calendar", "Rules and late marks"];

  const navItem = (name, onClick) => (
    <button
      key={name}
      onClick={onClick}
      className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium capitalize transition ${
        page === name
          ? "bg-white/15 font-semibold text-white shadow-2xs"
          : "text-slate-300 hover:bg-white/10 hover:text-white"
      }`}
    >
      <span>{name}</span>
      {page === name && <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />}
    </button>
  );

  return (
    <div className="orbit fixed inset-0 z-50 flex flex-col overflow-y-auto bg-slate-50 text-slate-900 md:flex-row md:overflow-hidden">
      {/* Left Sidebar */}
      <aside
        style={{ background: sidebarGradient }}
        className="flex shrink-0 flex-col justify-between p-4 text-white md:w-60 md:overflow-y-auto"
      >
        <div className="space-y-1">
          <div className="mb-4 flex items-center gap-2.5 px-2 pt-1">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 text-base">
              {theme.icon}
            </span>
            <div>
              <h1 className="text-base font-bold leading-tight tracking-tight">SmartHRMS</h1>
              <p className="text-[10px] font-medium uppercase tracking-wider text-slate-300">
                {isAdmin ? "Admin Console" : "Employee Orbit"}
              </p>
            </div>
          </div>

          {navItem("Home", () => setPage("Home"))}

          <p className="px-3 pt-4 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Personal</p>
          {mine.map((n) => navItem(n, () => setPage(n)))}

          {(isAdmin || tabs.length > 0) && (
            <p className="px-3 pt-4 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Organization
            </p>
          )}
          {isAdmin && navItem("Directory", () => setPage("Directory"))}
          {isAdmin && navItem("Policy report", openReport)}
          {tabs.map((t) => navItem(t, () => goTo(t)))}
          {user.role !== "employee" && navItem("Admin & Insights", () => setOpen(false))}
        </div>

        {/* Sidebar Footer Controls */}
        <div className="mt-6 space-y-3 border-t border-white/10 pt-4">
          <div className="space-y-1.5">
            <span className="block px-1 text-[11px] font-medium text-slate-300">Appearance</span>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-white/10 p-1 text-[11px] font-semibold">
              {[
                ["light", "☀️ Light"],
                ["dark", "🌙 Dark"],
                ["system", "💻 Auto"],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setMode(id)}
                  className={`cursor-pointer rounded-md py-1 text-center transition ${
                    mode === id ? "bg-white text-slate-900 shadow-2xs" : "text-slate-200 hover:bg-white/10"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <label className="block px-1 text-[11px] font-medium text-slate-300">
            Sidebar &amp; Accent Theme
            <select
              value={picked}
              onChange={(e) => {
                setPicked(e.target.value);
                try {
                  localStorage.setItem("orbit-colour", e.target.value);
                } catch {
                  /* ignore */
                }
              }}
              className="mt-1 w-full rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs text-white outline-none"
            >
              <option value="Auto" className="text-slate-900">
                Auto (Festival)
              </option>
              {Object.keys(COLOURS).map((c) => (
                <option key={c} className="text-slate-900">
                  {c}
                </option>
              ))}
            </select>
          </label>

          <button
            onClick={() => {
              sessionStorage.removeItem("token");
              window.location.reload();
            }}
            className="w-full cursor-pointer rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-left text-xs font-medium text-slate-200 transition hover:bg-rose-500/20 hover:text-white"
          >
            Log out
          </button>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="flex-1 md:overflow-y-auto">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 px-6 py-4 backdrop-blur-xs">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                  Welcome back, {displayName}
                </h2>
                <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                  {theme.greet} {theme.icon}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                {show(home.today)} · {user.role.replace("_", " ").toUpperCase()}
              </p>
            </div>

            {isAdmin && (
              <div className="flex flex-wrap items-center gap-2">
                <PrimaryBtn variant="secondary" onClick={() => goTo("employees")}>
                  + Add Employee
                </PrimaryBtn>
                <PrimaryBtn onClick={() => goTo("requests")}>Approval Queue</PrimaryBtn>
              </div>
            )}
          </div>
        </header>

        <main className="mx-auto max-w-7xl space-y-6 p-6">
          {message && (
            <div
              role="alert"
              className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
            >
              <span>{message}</span>
              <button onClick={() => setMessage("")} className="text-xs font-semibold underline">
                Dismiss
              </button>
            </div>
          )}
          {pages[page]}
        </main>
      </div>
    </div>
  );
}
