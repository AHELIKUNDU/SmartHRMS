import { useEffect, useState } from "react";
import Timeline from "./Timeline.jsx";
import Profile from "./Profile.jsx";
import { api } from "./services/api";
import { useThemeMode } from "./useThemeMode.js";
import "./orbit.css";

const card = "rounded-xl border border-slate-200 bg-white p-5 shadow-2xs";
const NAV = ["Home", "My Attendance", "Leaves", "Payslips & Tax", "My Profile", "Team & Holidays"];
const pad = (n) => String(n).padStart(2, "0");
const key = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const time = (v) => new Date(v).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const day = (d) =>
  new Date(`${d}T00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", weekday: "short" });
const elapsed = (ms) =>
  `${pad(Math.floor(ms / 3600000))}:${pad(Math.floor(ms / 60000) % 60)}:${pad(Math.floor(ms / 1000) % 60)}`;

export default function EmployeeHub({ user }) {
  const [mode, setMode] = useThemeMode();
  const [open, setOpen] = useState(true);
  const [page, setPage] = useState("Home");
  const [home, setHome] = useState(null);
  const [hub, setHub] = useState(null);
  const [shift, setShift] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [now, setNow] = useState(new Date());
  const [bell, setBell] = useState(false);
  const [menu, setMenu] = useState(false);
  const [message, setMessage] = useState("");

  async function load() {
    try {
      const [a, b, c, d] = await Promise.all([
        api("/orbit/home"),
        api("/hub"),
        api("/breaks/today"),
        api("/attendance/me"),
      ]);
      setHome(a);
      setHub(b);
      setShift(c);
      setSessions(d);
    } catch (e) {
      setMessage(e.message);
    }
  }

  useEffect(() => {
    if (!open) return;
    load();
    const tick = setInterval(() => setNow(new Date()), 1000);
    const refresh = setInterval(load, 20000);
    return () => {
      clearInterval(tick);
      clearInterval(refresh);
    };
  }, [open]);

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-5 right-5 z-50 rounded-full bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-lg"
      >
        🪐 My Orbit
      </button>
    );
  }

  if (!home || !hub || !shift) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-50 p-8 text-sm text-slate-600">
        {message || "Loading your workspace…"}
      </div>
    );
  }

  const running = sessions.find((s) => !s.clock_out);
  const todays = sessions.filter((s) => key(new Date(s.clock_in)) === home.today);
  const hour = now.getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  function goTo(name) {
    const tab = [...document.querySelectorAll("nav button")].find(
      (b) => b.textContent.trim().toLowerCase() === name.toLowerCase()
    );
    if (!tab) return setMessage(`There is no ${name} screen for your login`);
    setOpen(false);
    tab.click();
    setTimeout(() => tab.scrollIntoView(), 100);
  }

  async function send(path, body) {
    setMessage("");
    try {
      await api(path, { method: "POST", ...(body && { body: JSON.stringify(body) }) });
    } catch (e) {
      setMessage(e.message);
    }
    load();
  }

  const punch = () => {
    if (running && !window.confirm("End your work session?")) return;
    send(`/attendance/${running ? "clock-out" : "clock-in"}`);
  };

  const hero = (
    <div className={`${card} flex flex-wrap items-center justify-between gap-4 border-l-4 border-l-indigo-600`}>
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              running ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${running ? "bg-emerald-500 animate-pulse" : "bg-slate-400"}`} />
            {running ? "CLOCKED IN" : "CLOCKED OUT"}
          </span>
          {todays.length > 0 && (
            <span className="num text-xs text-slate-500">First in: {time(todays.at(-1).clock_in)}</span>
          )}
          {todays.length > 0 && (
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                shift.late_minutes ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"
              }`}
            >
              {shift.late_minutes ? `Late ${shift.late_minutes} min` : "On time"}
            </span>
          )}
        </div>

        <p className="num mt-2 text-3xl font-bold tracking-tight text-slate-900">
          {elapsed(running ? Math.max(0, now - new Date(running.clock_in)) : 0)}
        </p>

        <label className="mt-2 inline-flex items-center gap-2 text-xs font-medium text-slate-500">
          Work Mode
          <select
            disabled={!running}
            value={hub.mode}
            onChange={(e) => send("/hub/mode", { mode: e.target.value })}
            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700"
          >
            <option value="Office">Office</option>
            <option value="Remote">Remote</option>
          </select>
        </label>
      </div>

      <button
        onClick={punch}
        className={`fixed inset-x-4 bottom-4 z-10 rounded-xl px-8 py-3.5 text-sm font-bold text-white shadow-sm transition md:static ${
          running ? "bg-rose-600 hover:bg-rose-700" : "bg-emerald-600 hover:bg-emerald-700"
        }`}
      >
        {running ? "CLOCK OUT" : "CLOCK IN"}
      </button>
    </div>
  );

  const balances = (
    <div className="grid grid-cols-3 gap-3">
      {home.balances.map((b) => (
        <div key={b.type} className="rounded-lg border border-slate-200 p-3.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{b.type}</p>
          <p className="num mt-1 text-2xl font-bold text-slate-900">{b.left}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">days remaining</p>
        </div>
      ))}
    </div>
  );

  const holidays = (count) => {
    const list = home.holidays.filter((h) => h.date >= home.today).slice(0, count);
    return (
      <div className="mt-4 border-t border-slate-100 pt-3">
        <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">Upcoming Holidays</h3>
        {list.length === 0 && <p className="text-xs text-slate-500">No upcoming holidays scheduled.</p>}
        <ul className="space-y-1.5">
          {list.map((h) => (
            <li key={h.date + h.name} className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-800">{h.name}</span>
              <span className="num text-sky-700">{day(h.date)}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  };

  const actions = (
    <div className={`${card} space-y-2.5`}>
      <h3 className="text-sm font-bold text-slate-900">Quick Actions</h3>
      <button
        onClick={() => goTo("leave")}
        className="w-full rounded-lg bg-indigo-600 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
      >
        + Apply Leave
      </button>
      <button
        onClick={() => goTo("requests")}
        className="w-full rounded-lg border border-slate-200 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
      >
        Regularize Punch
      </button>
      <button
        disabled
        className="w-full rounded-lg border border-slate-200 py-2 text-xs font-semibold opacity-50"
      >
        Download Last Payslip
      </button>
    </div>
  );

  const payslip = (
    <div className={card}>
      <h3 className="text-sm font-bold text-slate-900">Latest Payslip</h3>
      <p className="mt-1 text-xs text-slate-500">
        No payslips yet. They will appear here once payroll is finalized.
      </p>
    </div>
  );

  function calendar() {
    const year = now.getFullYear();
    const month = now.getMonth();
    const worked = new Set(sessions.map((s) => key(new Date(s.clock_in))));
    const first = sessions.length ? key(new Date(sessions.at(-1).clock_in)) : home.today;

    return (
      <div className={card}>
        <h3 className="mb-3 text-sm font-bold text-slate-900">
          {now.toLocaleDateString([], { month: "long", year: "numeric" })} Attendance
        </h3>
        <div className="grid grid-cols-7 gap-1.5 text-center text-xs">
          {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
            <b key={d} className="text-slate-400">
              {d}
            </b>
          ))}
          {Array.from({ length: new Date(year, month, 1).getDay() }, (_, i) => (
            <span key={`b${i}`} />
          ))}
          {Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, i) => {
            const date = new Date(year, month, i + 1);
            const id = key(date);
            const off = home.holidays.some((h) => h.date === id) || home.leave_days.includes(id);
            const late = home.marks.some((m) => m.date === id);
            const absent = !off && date.getDay() % 6 !== 0 && !worked.has(id) && id >= first && id < home.today;
            const colour = off
              ? "bg-sky-100 text-sky-900"
              : late
              ? "bg-amber-100 text-amber-900"
              : worked.has(id)
              ? "bg-emerald-100 text-emerald-900"
              : absent
              ? "bg-rose-100 text-rose-900"
              : "bg-slate-50 text-slate-600";

            return (
              <button
                key={id}
                disabled={!late && !absent}
                onClick={() => goTo("requests")}
                title={late || absent ? "Request regularization" : ""}
                className={`num rounded-lg py-2 font-semibold ${colour} ${
                  id === home.today ? "ring-2 ring-indigo-600" : ""
                }`}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Green present · Amber late · Red absent · Blue leave or holiday
        </p>
      </div>
    );
  }

  const notices = (
    <div className={card}>
      <h3 className="text-sm font-bold text-slate-900">Team &amp; HR Circulars</h3>
      <p className="my-2 text-xs text-slate-600">
        On leave today: <strong>{hub.on_leave.join(", ") || "nobody in your team"}</strong>
      </p>
      {hub.announcements.length === 0 && <p className="text-xs text-slate-500">No active announcements.</p>}
      {hub.announcements.map((a) => (
        <div key={a.id} className="border-t border-slate-100 py-2 text-xs">
          <b className="text-slate-900">{a.title}</b>
          <p className="mt-1 whitespace-pre-wrap text-slate-600">{a.body}</p>
        </div>
      ))}
    </div>
  );

  const pages = {
    Home: (
      <div className="mx-auto grid max-w-7xl gap-5 xl:grid-cols-12">
        <div className="xl:col-span-12">{hero}</div>
        <div className="xl:col-span-12">
          <Timeline sessions={sessions} now={now} />
        </div>
        <div className={`${card} xl:col-span-8`}>
          <h3 className="mb-3 text-sm font-bold text-slate-900">Leave Balances</h3>
          {balances}
          {holidays(3)}
        </div>
        <div className="space-y-4 xl:col-span-4">
          {actions}
          {payslip}
        </div>
        <div className="xl:col-span-7">{calendar()}</div>
        <div className="xl:col-span-5">{notices}</div>
      </div>
    ),
    "My Attendance": (
      <div className="mx-auto max-w-7xl space-y-4">
        {hero}
        <Timeline sessions={sessions} now={now} />
        {calendar()}
      </div>
    ),
    Leaves: (
      <div className={`${card} mx-auto max-w-7xl`}>
        <h3 className="mb-3 text-sm font-bold text-slate-900">Leave Quotas &amp; Holidays</h3>
        {balances}
        <button
          onClick={() => goTo("leave")}
          className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
        >
          Apply or Check Leave
        </button>
        {holidays(5)}
      </div>
    ),
    "Payslips & Tax": (
      <div className="mx-auto max-w-7xl space-y-4">
        {payslip}
        <div className={card}>
          <h3 className="text-sm font-bold text-slate-900">Tax &amp; Investment Declarations</h3>
          <p className="mt-1 text-xs text-slate-500">
            Tax declaration window will open once payroll setup is active.
          </p>
        </div>
      </div>
    ),
    "My Profile": (
      <div className="mx-auto max-w-7xl">
        <Profile />
      </div>
    ),
    "Team & Holidays": (
      <div className="mx-auto max-w-7xl space-y-4">
        {notices}
        <div className={card}>{holidays(30)}</div>
      </div>
    ),
  };

  return (
    <div className="orbit fixed inset-0 z-50 flex overflow-hidden bg-slate-50 text-slate-900">
      {menu && (
        <button
          aria-label="Close menu"
          onClick={() => setMenu(false)}
          className="fixed inset-0 z-20 bg-black/40 md:hidden"
        />
      )}

      <aside
        className={`${
          menu ? "flex" : "hidden"
        } fixed inset-y-0 left-0 z-30 w-56 shrink-0 flex-col gap-1 overflow-y-auto border-r border-slate-200 bg-white p-3 md:static md:flex md:w-16 md:px-2 xl:w-[220px] xl:px-3`}
      >
        <p className="px-2 py-2 text-base font-bold text-indigo-600">
          🪐 <span className="md:hidden xl:inline">SmartHRMS</span>
        </p>

        {NAV.map((n, i) => (
          <button
            key={n}
            title={n}
            aria-label={n}
            onClick={() => {
              setPage(n);
              setMessage("");
              setMenu(false);
            }}
            className={`w-full rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
              page === n ? "bg-indigo-600 font-semibold text-white" : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            {["🏠", "🕘", "🌴", "🧾", "👤", "👥"][i]} <span className="md:hidden xl:inline">{n}</span>
          </button>
        ))}

        {user.role === "manager" && (
          <button
            title="Team approvals"
            aria-label="Team approvals"
            onClick={() => {
              setMenu(false);
              goTo("requests");
            }}
            className="w-full rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            ✅ <span className="md:hidden xl:inline">Team approvals</span>
          </button>
        )}

        <button
          title="Log out"
          aria-label="Log out"
          onClick={() => {
            sessionStorage.removeItem("token");
            window.location.reload();
          }}
          className="mt-4 w-full rounded-lg px-3 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50"
        >
          🚪 <span className="md:hidden xl:inline">Log out</span>
        </button>
      </aside>

      <div className="min-w-0 flex-1 overflow-y-auto">
        <div className="sticky top-0 z-10 flex h-16 items-center justify-between gap-2 border-b border-slate-200 bg-white px-6">
          <button aria-label="Open menu" onClick={() => setMenu(true)} className="text-2xl md:hidden">
            ☰
          </button>
          <p className="mr-auto min-w-0 truncate text-sm">
            <b>
              {greeting}, {home.name.split(" ")[0]}
            </b>{" "}
            · <span className="text-slate-500">{day(home.today)}</span> · Shift:{" "}
            <span className="num font-semibold">{shift.shift}</span>
          </p>
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setMode(mode === "light" ? "dark" : mode === "dark" ? "system" : "light")}
              title={`Theme mode: ${mode}`}
              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              {mode === "light" ? "☀️ Light" : mode === "dark" ? "🌙 Dark" : "💻 Auto"}
            </button>
            <button
              onClick={() => setBell(!bell)}
              aria-label="Announcements"
              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold"
            >
              🔔 {hub.announcements.length || ""}
            </button>
            <button
              onClick={() => setPage("My Profile")}
              aria-label="My profile"
              className="h-8 w-8 rounded-full bg-indigo-600 text-xs font-bold text-white"
            >
              {home.name[0].toUpperCase()}
            </button>
          </div>
        </div>

        {bell && <div className="mx-auto max-w-7xl px-6 pt-4">{notices}</div>}

        <main className="p-6 pb-24 md:pb-6">
          {message && (
            <p role="alert" className="mx-auto mb-3 max-w-7xl rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              {message}
            </p>
          )}
          {pages[page]}
        </main>
      </div>
    </div>
  );
}
