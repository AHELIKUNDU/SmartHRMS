import { useEffect, useState } from "react";
import { api } from "./services/api";
import BreakCard from "./BreakCard.jsx";
import Timeline from "./Timeline.jsx";
import AttendanceLog30 from "./AttendanceLog30.jsx";
import Console from "./Console.jsx";
import Directory from "./Directory.jsx";
import Dashboard from "./Dashboard.jsx";
import Requests from "./Requests.jsx";
import Leave from "./Leave.jsx";
import Locations from "./Locations.jsx";
import Analytics from "./Analytics.jsx";
import Departments from "./Departments.jsx";
import Employees from "./Employees.jsx";
import Announcements from "./Announcements.jsx";
import Insights from "./Insights.jsx";
import Users from "./Users.jsx";
import Profile from "./Profile.jsx";
import Payroll from "./Payroll.jsx";
import ThemeMenu from "./ThemeMenu.jsx";
import { useThemeMode } from "./useThemeMode.js";
import { getDayShiftConfig } from "./shiftSchedule.js";
import "./orbit.css";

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
  const { mode, setMode, swatch, setSwatch, density, setDensity } = useThemeMode();
  const [page, setPage] = useState("Overview");
  const [menuOpen, setMenuOpen] = useState(false);
  const [home, setHome] = useState(null);
  const [hours, setHours] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [month, setMonth] = useState(new Date());
  const [message, setMessage] = useState("");
  const [report, setReport] = useState([]);

  const [empList, setEmpList] = useState([]);
  const [selectedEmpId, setSelectedEmpId] = useState("me");
  const [inspectedSessions, setInspectedSessions] = useState([]);

  const isAdmin = ["super_admin", "hr_admin"].includes(user.role);

  async function load() {
    try {
      const data = await api("/orbit/home");
      setHome(data);
      if (data.has_profile) {
        setHours(await api("/me/summary"));
        setSessions(await api("/attendance/me"));
      }
      if (isAdmin) {
        api("/employees").then(setEmpList).catch(() => {});
      }
    } catch (e) {
      setMessage(e.message);
    }
  }

  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (selectedEmpId === "me") {
      setInspectedSessions(sessions);
    } else {
      api(`/attendance/employee/${selectedEmpId}`)
        .then(setInspectedSessions)
        .catch(() => setInspectedSessions([]));
    }
  }, [selectedEmpId, sessions]);

  if (!home) {
    return (
      <div className="orbit-shell-bg fixed inset-0 z-50 flex items-center justify-center p-8 text-sm font-medium text-slate-600">
        {message || "Loading Administration Console…"}
      </div>
    );
  }

  const clockedIn = hours?.clocked_in;
  const today = hours?.days?.at(-1);
  const upcoming = home.holidays.filter((h) => h.date >= home.today);
  const displayName = home.name ? home.name.charAt(0).toUpperCase() + home.name.slice(1) : "Administrator";

  async function punch() {
    if (clockedIn && !window.confirm("End your current work session?")) return;
    setMessage("");
    try {
      await api(`/attendance/${clockedIn ? "clock-out" : "clock-in"}`, { method: "POST" });
    } catch (e) {
      setMessage(e.message);
    }
    load();
  }

  function navigate(target) {
    setPage(target);
    setMenuOpen(false);
    setMessage("");
    if (target === "Policy Compliance") {
      api("/orbit/policy-report").then(setReport).catch((e) => setMessage(e.message));
    }
  }

  const PrimaryBtn = ({ onClick, children, variant = "primary" }) => (
    <button
      onClick={onClick}
      className={
        variant === "primary"
          ? "accent-bg cursor-pointer rounded-lg px-4 py-2 text-xs font-semibold text-white shadow-2xs transition hover:opacity-95"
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
        <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">Self-Service</span>
      </div>
      <div className="flex flex-wrap gap-2.5">
        <PrimaryBtn onClick={punch}>{clockedIn ? "Clock Out" : "Clock In"}</PrimaryBtn>
        <PrimaryBtn variant="secondary" onClick={() => navigate("Leave Management")}>Apply Leave</PrimaryBtn>
        <PrimaryBtn variant="secondary" onClick={() => navigate("Approvals & Requests")}>Regularize / Meeting</PrimaryBtn>
        <PrimaryBtn variant="secondary" onClick={() => navigate("Effective Hours")}>Working Hours</PrimaryBtn>
        <PrimaryBtn variant="secondary" onClick={() => navigate("Attendance Calendar")}>Calendar</PrimaryBtn>
      </div>
    </div>
  );

  const holidaysCard = (list) => (
    <div className={card}>
      <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Upcoming Holidays</h3>
          <p className="text-xs text-slate-500">Official regional holiday schedule</p>
        </div>
        {isAdmin && (
          <button onClick={() => navigate("Leave Management")} className="accent-text cursor-pointer text-xs font-semibold hover:underline">
            Manage
          </button>
        )}
      </div>

      {list.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4 text-center">
          <p className="text-xs font-medium text-slate-600">No upcoming holidays scheduled</p>
          <p className="mt-0.5 text-[11px] text-slate-400">Configure regional holidays under Leave Management.</p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {list.map((h) => (
            <li key={h.date + h.name} className="flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-1">
              <div>
                <p className="text-sm font-semibold text-slate-800">{h.name}</p>
                <p className="text-xs text-slate-500">{show(h.date)}</p>
              </div>
              <span className="shrink-0 rounded-md bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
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
                  <th key={h} className="px-5 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={head.length} className="px-5 py-8 text-center text-xs text-slate-500">
                    No records available.
                  </td>
                </tr>
              ) : (
                rows.map((r, i) => (
                  <tr key={i} className="transition hover:bg-slate-50/80">
                    {r.map((c, j) => (
                      <td key={j} className="px-5 py-3 text-slate-700">{c}</td>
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
    const year = month.getFullYear(), m = month.getMonth();
    const blanks = new Date(year, m, 1).getDay();
    const count = new Date(year, m + 1, 0).getDate();
    const worked = new Set(sessions.map((s) => key(new Date(s.clock_in))));
    const move = (n) => setMonth(new Date(year, m + n, 1));
    return (
      <div className={card}>
        <div className="mb-4 flex items-center justify-between">
          <button onClick={() => move(-1)} className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">
            Previous
          </button>
          <h3 className="text-sm font-bold text-slate-900">
            {month.toLocaleDateString([], { month: "long", year: "numeric" })}
          </h3>
          <button onClick={() => move(1)} className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">
            Next
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1.5 text-center text-xs">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <div key={d} className="py-1 font-semibold uppercase tracking-wider text-slate-400">{d}</div>
          ))}
          {Array.from({ length: blanks }, (_, i) => <span key={`b${i}`} />)}
          {Array.from({ length: count }, (_, i) => {
            const cellDate = new Date(year, m, i + 1);
            const id = key(cellDate);
            const dayCfg = getDayShiftConfig(cellDate);
            const holiday = home.holidays.find((h) => h.date === id);
            const late = home.marks?.some((e) => e.date === id);
            const firstSeen = sessions.length ? key(new Date(sessions.at(-1).clock_in)) : home.today;
            const onLeave = home.leave_days.includes(id);
            const absent = home.has_profile && !holiday && !onLeave && !dayCfg.isOff && !worked.has(id) && id >= firstSeen && id < home.today;
            const colour = holiday || onLeave
              ? "bg-sky-50 text-sky-900 ring-1 ring-sky-200"
              : late
              ? "bg-amber-50 text-amber-900 ring-1 ring-amber-200"
              : worked.has(id)
              ? "bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200"
              : absent
              ? "bg-rose-50 text-rose-900 ring-1 ring-rose-200"
              : "bg-slate-50 text-slate-600";
            return (
              <div
                key={id}
                title={late || absent ? "Click to request regularization" : holiday?.name || dayCfg.label}
                onClick={late || absent ? () => navigate("Approvals & Requests") : undefined}
                className={`min-h-16 rounded-lg p-1.5 text-left font-mono transition ${colour} ${
                  late || absent ? "cursor-pointer hover:opacity-85" : ""
                } ${id === home.today ? "accent-border ring-2" : ""}`}
              >
                <span className="font-semibold">{i + 1}</span>
                {holiday && <p className="mt-1 truncate font-sans text-[10px] font-medium">{holiday.name}</p>}
                {!holiday && dayCfg.isHalfDaySat && <p className="mt-1 truncate font-sans text-[10px] text-slate-500">10–3 Half</p>}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const hoursCards = today && (
    <div className="grid gap-4 sm:grid-cols-3">
      {[
        ["Effective Hours Today", hm(today.effective_minutes)],
        ["Gross Hours Today", hm(today.gross_minutes)],
        ["First Clock-In", time(today.first_in)],
      ].map(([l, v]) => (
        <div key={l} className={card}>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{l}</p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">{v}</p>
        </div>
      ))}
    </div>
  );

  const rules = (
    <div className={card}>
      <h3 className="mb-3 text-sm font-bold text-slate-900">Attendance &amp; Leave Policy Guidelines</h3>
      <ul className="list-disc space-y-2 pl-5 text-sm text-slate-600">
        <li><strong>Monday – Friday:</strong> Full shift <strong>09:30 AM to 06:30 PM</strong> (1 hour total break, 8h 0m effective). 15-minute grace applies up to 3 times per month.</li>
        <li><strong>Saturday Schedule:</strong> <strong>1st &amp; 3rd Saturdays</strong> are Weekly Offs; <strong>2nd &amp; 4th Saturdays</strong> are half-day shifts from <strong>10:00 AM to 03:00 PM</strong> with a 30-minute break (4h 30m effective).</li>
        <li>Every <strong>3rd late mark</strong> deducts 0.5 day from Casual Leave, then Earned Leave, otherwise Loss of Pay (LOP).</li>
        <li>Arriving more than 2 hours past shift start without an approved exception is recorded as a half-day.</li>
        <li><strong>Sandwich Policy:</strong> Weekly offs and public holidays falling between two consecutive leave days are counted as leave.</li>
      </ul>
    </div>
  );

  const policyPage = home.has_profile && (
    <div className="space-y-4">
      {home.unpaid_days > 0 && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
          Year-to-date Loss of Pay (LOP): {home.unpaid_days} day(s)
        </div>
      )}
      {table(["Date", "Exception Event", "Deduction (Days)"], home.marks.map((e) => [show(e.date), e.what, e.deduct || "–"]))}
    </div>
  );

  const pages = {
    Overview: (
      <div className="space-y-6">
        <Console onApprovals={() => navigate("Approvals & Requests")} />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">{holidaysCard(upcoming.slice(0, 5))}</div>
          <div className="lg:col-span-5">
            <div className={card}>
              <h3 className="text-sm font-bold text-slate-900">Administrative Shortcuts</h3>
              <p className="mt-0.5 text-xs text-slate-500">Direct access to core HR &amp; payroll operations</p>
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <PrimaryBtn variant="secondary" onClick={() => navigate("Employees")}>Employee Master</PrimaryBtn>
                <PrimaryBtn variant="secondary" onClick={() => navigate("Approvals & Requests")}>Approval Queue</PrimaryBtn>
                <PrimaryBtn variant="secondary" onClick={() => navigate("Payroll & Compliance")}>Run Payroll</PrimaryBtn>
                <PrimaryBtn variant="secondary" onClick={() => navigate("Policy Compliance")}>Compliance Report</PrimaryBtn>
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
    "Live Telemetry": <Dashboard role={user.role} />,
    "Approvals & Requests": <div className={card}><Requests role={user.role} /></div>,
    "Leave Management": <div className={card}><Leave role={user.role} /></div>,
    "Payroll & Compliance": <Payroll />,
    Employees: <div className={card}><Employees canEdit={isAdmin} /></div>,
    Departments: <div className={card}><Departments canEdit={isAdmin} /></div>,
    Locations: <div className={card}><Locations role={user.role} /></div>,
    Directory: <Directory />,
    Analytics: (
      <div className="space-y-6">
        <div className={card}><Analytics /></div>
        <div className={card}><Insights /></div>
      </div>
    ),
    Announcements: <div className={card}><Announcements /></div>,
    "System Users": <div className={card}><Users /></div>,
    "Policy Compliance": table(
      ["Employee", "Late Marks", "Half-Days", "Deducted", "Loss of Pay"],
      report.map((r) => [r.name, r.late_marks, r.half_days, r.deducted, r.unpaid])
    ),
    "My Profile": <Profile />,
    Attendance: (
      <div className="space-y-5">
        {actions}
        <Timeline sessions={sessions} now={new Date()} />
        <BreakCard />

        {isAdmin && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5 shadow-2xs">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Employee 30-Day Attendance Audit</h3>
              <p className="text-xs text-slate-500">
                Inspect effective hours, break durations, gross hours, and arrival logs per employee
              </p>
            </div>
            <select
              value={selectedEmpId}
              onChange={(e) => setSelectedEmpId(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold"
            >
              <option value="me">My Attendance Record</option>
              {empList.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.full_name || `${e.first_name || ""} ${e.last_name || ""}`.trim()} ({e.employee_code || `EMP-${e.id}`})
                </option>
              ))}
            </select>
          </div>
        )}

        <AttendanceLog30
          sessions={inspectedSessions}
          holidays={home.holidays}
          leaveDays={selectedEmpId === "me" ? home.leave_days : []}
          marks={selectedEmpId === "me" ? home.marks : []}
          title={selectedEmpId === "me" ? "My Last 30 Days Attendance Log" : "Employee Last 30 Days Attendance Log"}
          onRegularize={() => navigate("Approvals & Requests")}
        />
      </div>
    ),
    "Effective Hours": (
      <div className="space-y-4">
        {hoursCards}
        {hours &&
          table(
            ["Date", "First In", "Last Out", "Gross Hours", "Effective Hours"],
            [...hours.days].reverse().map((d) => [d.day, time(d.first_in), time(d.last_out), hm(d.gross_minutes), hm(d.effective_minutes)])
          )}
      </div>
    ),
    "Attendance Calendar": calendar(),
    "Policy & Rules": (
      <div className="space-y-4">
        {policyPage}
        {rules}
      </div>
    ),
  };

  const orgNav = [
    "Overview",
    "Live Telemetry",
    "Approvals & Requests",
    "Leave Management",
    "Payroll & Compliance",
    "Employees",
    "Departments",
    "Directory",
    "Locations",
    "Analytics",
    "Announcements",
    "Policy Compliance",
    ...(user.role === "super_admin" ? ["System Users"] : []),
  ];

  const personalNav = home.has_profile
    ? ["Attendance", "Effective Hours", "Attendance Calendar", "Policy & Rules", "My Profile"]
    : ["Attendance Calendar", "Policy & Rules", "My Profile"];

  const navButton = (name) => {
    const active = page === name;
    return (
      <button
        key={name}
        onClick={() => navigate(name)}
        className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
          active ? "accent-bg font-semibold text-white shadow-2xs" : "text-slate-700 hover:bg-slate-100"
        }`}
      >
        <span>{name}</span>
      </button>
    );
  };

  return (
    <div className="orbit orbit-shell-bg fixed inset-0 z-50 flex overflow-hidden text-slate-900">
      {menuOpen && (
        <button aria-label="Close menu" onClick={() => setMenuOpen(false)} className="fixed inset-0 z-20 bg-black/40 md:hidden" />
      )}

      <aside
        className={`${
          menuOpen ? "flex" : "hidden"
        } fixed inset-y-0 left-0 z-30 w-60 shrink-0 flex-col justify-between overflow-y-auto border-r border-slate-200 bg-white p-4 md:static md:flex`}
      >
        <div className="space-y-1">
          <div className="mb-5 flex items-center gap-2.5 border-b border-slate-100 px-2 pb-4 pt-1">
            <span className="accent-bg flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold tracking-wider text-white">
              SH
            </span>
            <div>
              <h1 className="text-sm font-bold leading-tight tracking-tight text-slate-900">SmartHRMS</h1>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Enterprise Console</p>
            </div>
          </div>

          <p className="px-3 pt-1 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Workforce &amp; Ops</p>
          {orgNav.map(navButton)}

          <p className="px-3 pt-4 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Self-Service</p>
          {personalNav.map(navButton)}
        </div>

        <button
          onClick={() => {
            sessionStorage.removeItem("token");
            window.location.reload();
          }}
          className="mt-6 w-full cursor-pointer rounded-lg border border-slate-200 px-3 py-2 text-left text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
        >
          Sign out
        </button>
      </aside>

      <div className="min-w-0 flex-1 overflow-y-auto">
        <div className="sticky top-0 z-20 border-b border-slate-200 bg-white px-6 py-3.5">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button aria-label="Open menu" onClick={() => setMenuOpen(true)} className="text-lg font-bold md:hidden">
                Menu
              </button>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                    Welcome, {displayName}
                  </h2>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                    {user.role.replace("_", " ")}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  {show(home.today)} · {page}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <PrimaryBtn variant="secondary" onClick={() => navigate("Employees")}>Add Employee</PrimaryBtn>
              <PrimaryBtn onClick={() => navigate("Approvals & Requests")}>Approval Queue</PrimaryBtn>
              <ThemeMenu
                mode={mode}
                setMode={setMode}
                swatch={swatch}
                setSwatch={setSwatch}
                density={density}
                setDensity={setDensity}
              />
            </div>
          </div>
        </div>

        <main className="mx-auto max-w-7xl space-y-6 p-6">
          {message && (
            <div role="alert" className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
              <span>{message}</span>
              <button onClick={() => setMessage("")} className="text-xs font-semibold underline">Dismiss</button>
            </div>
          )}
          {pages[page]}
        </main>
      </div>
    </div>
  );
}
