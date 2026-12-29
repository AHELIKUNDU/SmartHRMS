import { useEffect, useState } from "react";
import { api } from "./services/api";
import BreakCard from "./BreakCard.jsx";
import Console from "./Console.jsx";
import Directory from "./Directory.jsx";
import "./orbit.css";

const THEMES = {
  Default: { match: null, colors: ["#4338ca", "#7c3aed"], icon: "🪐", greet: "Have a great day" },
  "New Year": { match: /new year/i, colors: ["#0f172a", "#b45309"], icon: "🎆", greet: "Happy New Year" },
  Republic: { match: /republic|independence/i, colors: ["#c2410c", "#15803d"], icon: "🇮🇳", greet: "Jai Hind" },
  Holi: { match: /holi\b|dol/i, colors: ["#db2777", "#0891b2"], icon: "🎨", greet: "Happy Holi" },
  Eid: { match: /eid/i, colors: ["#065f46", "#0f766e"], icon: "🌙", greet: "Eid Mubarak" },
  "Durga Puja": { match: /durga|puja|dussehra|navami|dashami/i, colors: ["#b91c1c", "#ea580c"], icon: "🌺", greet: "Happy Durga Puja" },
  Diwali: { match: /diwali|deepavali|kali/i, colors: ["#7c2d12", "#d97706"], icon: "🪔", greet: "Happy Diwali" },
  Christmas: { match: /christmas/i, colors: ["#14532d", "#b91c1c"], icon: "🎄", greet: "Merry Christmas" },
};

const COLOURS = {
  Slate: ["#0f172a", "#0f172a"],
  Indigo: ["#4338ca", "#7c3aed"],
  Blue: ["#1d4ed8", "#0369a1"],
  Teal: ["#0f766e", "#0e7490"],
  Green: ["#15803d", "#047857"],
  Red: ["#b91c1c", "#be123c"],
  Orange: ["#c2410c", "#b45309"],
  Pink: ["#be185d", "#a21caf"],
  Purple: ["#7e22ce", "#5b21b6"],
  Black: ["#0f172a", "#334155"],
};

const savedColour = () => {
  try {
    const value = localStorage.getItem("orbit-colour");
    return COLOURS[value] || value === "Auto" ? value : "Slate";
  } catch {
    return "Slate";
  }
};

// A holiday in HR's list themes the app from 5 days before until 2 days after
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

const hm = (m) => `${Math.floor(m / 60)}h ${m % 60}m`;
const time = (v) => (v ? new Date(v).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "–");
const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const show = (d) => new Date(`${d}T00:00`).toLocaleDateString([], { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const card = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";

export default function Orbit({ user }) {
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
    setTabs([...document.querySelectorAll("nav button")].map((b) => b.textContent.trim())
      .filter((t) => !/dashboard/i.test(t)));
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [open]);

  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="fixed bottom-5 right-5 z-50 rounded-full bg-indigo-700 px-5 py-3 font-semibold text-white shadow-lg">
        🪐 My Orbit
      </button>
    );

  if (!home) return <div className="fixed inset-0 z-50 bg-slate-100 p-8">{message || "Loading your orbit…"}</div>;

  const seasonal = THEMES[festival(home.holidays, home.today)];
  // a chosen colour replaces the colours only; the festival greeting stays
  const theme = picked === "Auto" ? seasonal : { ...seasonal, colors: COLOURS[picked] };
  const gradient = `linear-gradient(135deg, ${theme.colors[0]}, ${theme.colors[1]})`;
  const action = { background: picked === "Slate" ? "#4f46e5" : theme.colors[0] };
  const isAdmin = ["super_admin", "hr_admin"].includes(user.role);
  const clockedIn = hours?.clocked_in;
  const today = hours?.days.at(-1);
  const upcoming = home.holidays.filter((h) => h.date >= home.today);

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
    const tab = [...document.querySelectorAll("nav button")]
      .find((b) => b.textContent.trim().toLowerCase() === name.toLowerCase());
    if (!tab) return setMessage(`There is no ${name} screen for your login`);
    setOpen(false);
    tab.click();
    setTimeout(() => tab.scrollIntoView(), 100);
  }

  const Button = ({ onClick, children }) => (
    <button onClick={onClick} style={action} className="rounded-xl px-4 py-3 font-semibold text-white">{children}</button>
  );

  const actions = home.has_profile && (
    <div className={card}>
      <h3 className="mb-3 font-semibold">Quick access</h3>
      <div className="flex flex-wrap gap-3">
        <Button onClick={punch}>{clockedIn ? "Clock out" : "Clock in"}</Button>
        <Button onClick={() => goTo("leave")}>Apply leave</Button>
        <Button onClick={() => goTo("requests")}>Correction or meeting</Button>
        <Button onClick={() => setPage("Effective hours")}>My hours</Button>
        <Button onClick={() => setPage("Calendar")}>Calendar</Button>
      </div>
    </div>
  );

  const balances = home.has_profile && (
    <div className="grid gap-3 sm:grid-cols-3">
      {home.balances.map((b) => (
        <div key={b.type} className={card}>
          <p className="text-sm text-slate-500">{b.type} leave</p>
          <p className="text-3xl font-bold">{b.left}</p>
          <p className="text-xs text-slate-500">{b.used} used of {b.total}</p>
        </div>
      ))}
    </div>
  );

  const holidays = (list) => (
    <div className={card}>
      <h3 className="mb-2 font-semibold">Holidays</h3>
      {list.length === 0 && <p className="text-slate-500">No holidays added yet. HR can add them on the leave screen.</p>}
      <ul className="divide-y divide-slate-100">
        {list.map((h) => <li key={h.date + h.name} className="flex justify-between py-2"><span>{h.name}</span><span className="text-slate-500">{show(h.date)}</span></li>)}
      </ul>
    </div>
  );

  function table(head, rows) {
    return (
      <div className={`${card} overflow-x-auto`}>
        <table className="w-full text-left text-sm">
          <thead className="text-slate-500"><tr>{head.map((h) => <th key={h} className="py-2">{h}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-slate-100">{r.map((c, j) => <td key={j} className="py-2">{c}</td>)}</tr>)}</tbody>
        </table>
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
        <div className="mb-3 flex items-center justify-between">
          <button onClick={() => move(-1)} aria-label="Previous month">◀</button>
          <h3 className="font-semibold">{month.toLocaleDateString([], { month: "long", year: "numeric" })}</h3>
          <button onClick={() => move(1)} aria-label="Next month">▶</button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-sm">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <b key={d}>{d}</b>)}
          {Array.from({ length: blanks }, (_, i) => <span key={`b${i}`} />)}
          {Array.from({ length: count }, (_, i) => {
            const id = key(new Date(year, m, i + 1));
            const holiday = home.holidays.find((h) => h.date === id);
            const late = home.marks?.some((e) => e.date === id);
            const weekend = [0, 6].includes(new Date(year, m, i + 1).getDay());
            const firstSeen = sessions.length ? key(new Date(sessions.at(-1).clock_in)) : home.today;
            const onLeave = home.leave_days.includes(id);
            const absent = home.has_profile && !holiday && !onLeave && !weekend && !worked.has(id) && id >= firstSeen && id < home.today;
            const colour = holiday || onLeave ? "bg-sky-200" : late ? "bg-amber-200"
              : worked.has(id) ? "bg-emerald-200" : absent ? "bg-rose-200" : "bg-slate-50";
            return (
              <div key={id} title={late || absent ? "Click to request a correction" : holiday?.name}
                onClick={late || absent ? () => goTo("requests") : undefined} className={`min-h-14 rounded-lg p-1 ${colour} ${id === home.today ? "ring-2 ring-indigo-600" : ""}`}>
                {i + 1}
                {holiday && <p className="truncate text-xs">{holiday.name}</p>}
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-slate-500">Green: present · Amber: late or early exit · Red: absent · Blue: leave or holiday. Click an amber or red day to request a correction.</p>
      </div>
    );
  }

  const hoursCards = today && (
    <div className="grid gap-3 sm:grid-cols-3">
      {[["Effective today", hm(today.effective_minutes)], ["Gross today", hm(today.gross_minutes)], ["First in", time(today.first_in)]].map(([l, v]) => (
        <div key={l} className={card}><p className="text-sm text-slate-500">{l}</p><p className="text-2xl font-bold">{v}</p></div>
      ))}
    </div>
  );

  const rules = (
    <div className={card}>
      <h3 className="mb-2 font-semibold">Company rules</h3>
      <ul className="list-disc space-y-1 pl-5 text-sm">
        <li>Your assigned shift (10:00 AM to 6:00 PM unless HR changes it). Arriving up to 15 minutes late is free 3 times a month.</li>
        <li>Every 3rd late mark deducts half a day from casual leave, then earned leave, otherwise loss of pay.</li>
        <li>More than 2 hours late without an approved meeting counts as a half-day.</li>
        <li>Leaving more than 30 minutes early counts as a late mark.</li>
        <li>Sandwich rule: weekends and holidays between two leave days are counted as leave.</li>
      </ul>
    </div>
  );

  const policyPage = home.has_profile && (
    <>
      {home.unpaid_days > 0 && <p className="font-semibold text-red-700">Loss of pay this year: {home.unpaid_days} day(s)</p>}
      {table(["Date", "This month", "Deducted (days)"], home.marks.map((e) => [show(e.date), e.what, e.deduct || "–"]))}
    </>
  );

  function openReport() {
    setPage("Policy report");
    api("/orbit/policy-report").then(setReport).catch((e) => setMessage(e.message));
  }

  const pages = {
    "Rules and late marks": <>{policyPage}{rules}</>,
    Directory: <Directory />,
    "Policy report": table(["Employee", "Late marks", "Half-days", "Deducted", "Loss of pay"],
      report.map((r) => [r.name, r.late_marks, r.half_days, r.deducted, r.unpaid])),
    Home: isAdmin ? <><Console onApprovals={() => goTo("requests")} />{holidays(upcoming.slice(0, 6))}</>
      : <>{actions}{home.has_profile && <BreakCard />}{balances}{holidays(upcoming.slice(0, 6))}</>,
    Attendance: <>{actions}<BreakCard />{table(["Date", "In", "Out", "Note"], sessions.map((s) => [
      new Date(s.clock_in).toLocaleDateString(), time(s.clock_in), s.clock_out ? time(s.clock_out) : "now", s.reason?.replaceAll("_", " ").toLowerCase()]))}</>,
    Leave: <>{balances}<div><Button onClick={() => goTo("leave")}>Apply or check leave</Button></div>{holidays(home.holidays)}</>,
    "Effective hours": <>{hoursCards}{hours && table(["Day", "First in", "Last out", "Gross", "Effective"], [...hours.days].reverse()
      .map((d) => [d.day, time(d.first_in), time(d.last_out), hm(d.gross_minutes), hm(d.effective_minutes)]))}</>,
    Actions: <>{actions}{home.has_profile && <BreakCard />}</>,
    Calendar: calendar(),
  };
  const mine = home.has_profile ? ["Attendance", "Leave", "Effective hours", "Actions", "Calendar", "Rules and late marks"] : ["Calendar", "Rules and late marks"];
  const item = (name, onClick) => (
    <button key={name} onClick={onClick} className={`rounded-lg px-3 py-2 text-left capitalize ${page === name ? "bg-white/25 font-semibold" : "hover:bg-white/10"}`}>{name}</button>
  );

  return (
    <div className="orbit fixed inset-0 z-50 flex flex-col overflow-y-auto bg-slate-50 md:flex-row md:overflow-hidden">
      <aside style={{ background: gradient }} className="flex shrink-0 flex-col gap-1 p-4 text-white md:w-56 md:overflow-y-auto">
        <h1 className="mb-3 text-xl font-bold">{theme.icon} My Orbit</h1>
        {item("Home", () => setPage("Home"))}
        <p className="mt-3 text-xs uppercase opacity-70">Me</p>
        {mine.map((n) => item(n, () => setPage(n)))}
        {isAdmin && item("Directory", () => setPage("Directory"))}
        {["super_admin", "hr_admin"].includes(user.role) && item("Policy report", openReport)}
        {(tabs.length > 0 || user.role !== "employee") && <p className="mt-3 text-xs uppercase opacity-70">Workspace</p>}
        {tabs.map((t) => item(t, () => goTo(t)))}
        {user.role !== "employee" && item("Admin and insights", () => setOpen(false))}
        <label className="mt-4 text-xs">Colour
          <select value={picked} onChange={(e) => {
            setPicked(e.target.value);
            try { localStorage.setItem("orbit-colour", e.target.value); } catch { /* not saved */ }
          }} className="mt-1 w-full rounded bg-white p-1 text-slate-900">
            <option value="Auto">Auto (festival)</option>
            {Object.keys(COLOURS).map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        {item("Log out", () => { sessionStorage.removeItem("token"); window.location.reload(); })}
      </aside>
      <main className="flex-1 space-y-4 p-6 md:overflow-y-auto">
        <div style={{ background: gradient }} className="rounded-2xl p-6 text-white shadow">
          <p className="text-3xl font-bold">Welcome, {home.name}!</p>
          <p className="opacity-90">{theme.greet} {theme.icon} · {show(home.today)}</p>
        </div>
        {message && <p role="alert" className="text-red-700">{message}</p>}
        {pages[page]}
      </main>
    </div>
  );
}
