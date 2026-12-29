import { useEffect, useState } from "react";
import Timeline from "./Timeline.jsx";
import Profile from "./Profile.jsx";
import { api } from "./services/api";
import "./orbit.css";

const card = "rounded-xl border border-slate-200 bg-white p-4";
const NAV = ["Home", "My Attendance", "Leaves", "Payslips & Tax", "My Profile", "Team & Holidays"];
const pad = (n) => String(n).padStart(2, "0");
const key = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const time = (v) => new Date(v).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const day = (d) => new Date(`${d}T00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", weekday: "short" });
const elapsed = (ms) => `${pad(Math.floor(ms / 3600000))}:${pad(Math.floor(ms / 60000) % 60)}:${pad(Math.floor(ms / 1000) % 60)}`;

export default function EmployeeHub({ user }) {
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
      const [a, b, c, d] = await Promise.all([api("/orbit/home"), api("/hub"), api("/breaks/today"), api("/attendance/me")]);
      setHome(a); setHub(b); setShift(c); setSessions(d);
    } catch (e) {
      setMessage(e.message);
    }
  }

  useEffect(() => {
    if (!open) return;
    load();
    const tick = setInterval(() => setNow(new Date()), 1000);
    const refresh = setInterval(load, 20000);
    return () => { clearInterval(tick); clearInterval(refresh); };
  }, [open]);

  if (!open)
    return <button onClick={() => setOpen(true)} className="fixed bottom-5 right-5 z-50 rounded-full bg-indigo-600 px-5 py-3 font-semibold text-white">My Orbit</button>;
  if (!home || !hub || !shift)
    return <div className="fixed inset-0 z-50 bg-slate-50 p-8">{message || "Loading…"}</div>;

  const running = sessions.find((s) => !s.clock_out);
  const todays = sessions.filter((s) => key(new Date(s.clock_in)) === home.today);
  const hour = now.getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  function goTo(name) {
    const tab = [...document.querySelectorAll("nav button")].find((b) => b.textContent.trim().toLowerCase() === name);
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
    <div className={`${card} flex flex-wrap items-center justify-between gap-4`}>
      <div>
        <p className="font-semibold">
          Status: {running ? "IN" : "OUT"}
          {todays.length > 0 && <span className="num"> · {time(todays.at(-1).clock_in)}</span>}
          {todays.length > 0 && <span className={`ml-2 rounded-full px-2 py-1 text-xs ${shift.late_minutes ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>{shift.late_minutes ? `Late ${shift.late_minutes} min` : "On time"}</span>}
        </p>
        <p className="num text-3xl font-semibold">{elapsed(running ? Math.max(0, now - new Date(running.clock_in)) : 0)}</p>
        <label className="text-sm text-slate-500">Mode{" "}
          <select disabled={!running} value={hub.mode} onChange={(e) => send("/hub/mode", { mode: e.target.value })} className="rounded border border-slate-200 p-1">
            <option>Office</option><option>Remote</option>
          </select>
        </label>
      </div>
      <button onClick={punch} className={`fixed inset-x-4 bottom-4 z-10 md:static rounded-xl px-10 py-4 text-lg font-bold text-white ${running ? "bg-rose-500" : "bg-emerald-600"}`}>
        {running ? "CLOCK OUT" : "CLOCK IN"}
      </button>
    </div>
  );

  const balances = (
    <div className="grid grid-cols-3 gap-2">
      {home.balances.map((b) => (
        <div key={b.type} className="rounded-lg border border-slate-200 p-3">
          <p className="text-sm text-slate-500">{b.type}</p>
          <p className="num text-2xl font-semibold">{b.left}</p>
        </div>
      ))}
    </div>
  );

  const holidays = (count) => {
    const list = home.holidays.filter((h) => h.date >= home.today).slice(0, count);
    return (
      <>
        <h3 className="mb-1 mt-4 font-semibold">Upcoming holidays</h3>
        {list.length === 0 && <p className="text-sm text-slate-500">None added yet.</p>}
        {list.map((h) => <p key={h.date + h.name} className="text-sm"><span className="num text-sky-700">{day(h.date)}</span> · {h.name}</p>)}
      </>
    );
  };

  const actions = (
    <div className={`${card} space-y-2`}>
      <h3 className="font-semibold">Quick actions</h3>
      <button onClick={() => goTo("leave")} className="w-full rounded-lg bg-indigo-600 py-2 font-semibold text-white">+ Apply leave</button>
      <button onClick={() => goTo("requests")} className="w-full rounded-lg border border-slate-200 py-2">Regularize punch</button>
      <button disabled className="w-full rounded-lg border border-slate-200 py-2 opacity-50">Download last payslip</button>
    </div>
  );

  const payslip = (
    <div className={card}>
      <h3 className="font-semibold">Latest payslip</h3>
      <p className="text-sm text-slate-500">No payslips yet. They will appear here once payroll is set up.</p>
    </div>
  );

  function calendar() {
    const year = now.getFullYear(), month = now.getMonth();
    const worked = new Set(sessions.map((s) => key(new Date(s.clock_in))));
    const first = sessions.length ? key(new Date(sessions.at(-1).clock_in)) : home.today;
    return (
      <div className={card}>
        <h3 className="mb-2 font-semibold">{now.toLocaleDateString([], { month: "long", year: "numeric" })} attendance</h3>
        <div className="grid grid-cols-7 gap-1 text-center text-sm">
          {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => <b key={d}>{d}</b>)}
          {Array.from({ length: new Date(year, month, 1).getDay() }, (_, i) => <span key={`b${i}`} />)}
          {Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, i) => {
            const date = new Date(year, month, i + 1), id = key(date);
            const off = home.holidays.some((h) => h.date === id) || home.leave_days.includes(id);
            const late = home.marks.some((m) => m.date === id);
            const absent = !off && date.getDay() % 6 !== 0 && !worked.has(id) && id >= first && id < home.today;
            const colour = off ? "bg-sky-200" : late ? "bg-amber-200" : worked.has(id) ? "bg-emerald-200" : absent ? "bg-rose-200" : "bg-slate-50";
            return (
              <button key={id} disabled={!late && !absent} onClick={() => goTo("requests")} title={late || absent ? "Request regularization" : ""}
                className={`num rounded py-2 ${colour} ${id === home.today ? "ring-2 ring-indigo-600" : ""}`}>{i + 1}</button>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-slate-500">Green present · Amber late · Red absent · Blue leave or holiday</p>
      </div>
    );
  }

  const notices = (
    <div className={card}>
      <h3 className="font-semibold">Team &amp; HR circulars</h3>
      <p className="my-2 text-sm">On leave today: {hub.on_leave.join(", ") || "nobody in your team"}</p>
      {hub.announcements.length === 0 && <p className="text-sm text-slate-500">No announcements.</p>}
      {hub.announcements.map((a) => (
        <div key={a.id} className="border-t border-slate-100 py-2 text-sm"><b>{a.title}</b><p className="whitespace-pre-wrap">{a.body}</p></div>
      ))}
    </div>
  );

  const pages = {
    Home: (
      <div className="grid gap-4 xl:grid-cols-12">
        <div className="xl:col-span-12">{hero}</div>
        <div className="xl:col-span-12"><Timeline sessions={sessions} now={now} /></div>
        <div className={`${card} xl:col-span-8`}><h3 className="mb-2 font-semibold">Leave balances</h3>{balances}{holidays(3)}</div>
        <div className="space-y-4 xl:col-span-4">{actions}{payslip}</div>
        <div className="xl:col-span-7">{calendar()}</div>
        <div className="xl:col-span-5">{notices}</div>
      </div>
    ),
    "My Attendance": <div className="space-y-4">{hero}<Timeline sessions={sessions} now={now} />{calendar()}</div>,
    Leaves: <div className={card}>{balances}<button onClick={() => goTo("leave")} className="mt-3 rounded-lg bg-indigo-600 px-4 py-2 text-white">Apply or check leave</button>{holidays(5)}</div>,
    "Payslips & Tax": <div className="space-y-4">{payslip}<div className={card}>Tax declarations are not available yet.</div></div>,
    "My Profile": <Profile />,
    "Team & Holidays": <div className="space-y-4">{notices}<div className={card}>{holidays(30)}</div></div>,
  };

  return (
    <div className="orbit fixed inset-0 z-50 flex overflow-hidden bg-slate-50">
      {menu && <button aria-label="Close menu" onClick={() => setMenu(false)} className="fixed inset-0 z-20 bg-black/40 md:hidden" />}
      <aside className={`${menu ? "flex" : "hidden"} fixed inset-y-0 left-0 z-30 w-56 shrink-0 flex-col gap-1 overflow-y-auto border-r border-slate-200 bg-white p-3 md:static md:flex md:w-16 md:px-2 xl:w-[220px] xl:px-3`}>
        <p className="py-2 text-lg font-bold text-indigo-600">🪐 <span className="md:hidden xl:inline">My Orbit</span></p>
        {NAV.map((n, i) => (
          <button key={n} title={n} aria-label={n} onClick={() => { setPage(n); setMessage(""); setMenu(false); }} className={`rounded-lg px-3 py-2 text-left ${page === n ? "bg-indigo-600 font-semibold text-white" : "hover:bg-slate-100"}`}>
            {["🏠", "🕘", "🌴", "🧾", "👤", "👥"][i]} <span className="md:hidden xl:inline">{n}</span>
          </button>
        ))}
        {user.role === "manager" && <button title="Team approvals" aria-label="Team approvals" onClick={() => { setMenu(false); goTo("requests"); }} className="rounded-lg px-3 py-2 text-left hover:bg-slate-100">✅ <span className="md:hidden xl:inline">Team approvals</span></button>}
        <button title="Log out" aria-label="Log out" onClick={() => { sessionStorage.removeItem("token"); window.location.reload(); }} className="rounded-lg px-3 py-2 text-left text-rose-600">🚪 <span className="md:hidden xl:inline">Log out</span></button>
      </aside>
      <div className="min-w-0 flex-1 overflow-y-auto">
        <div className="sticky top-0 z-10 flex h-16 items-center justify-between gap-2 border-b border-slate-200 bg-white px-4">
          <button aria-label="Open menu" onClick={() => setMenu(true)} className="text-2xl md:hidden">☰</button>
          <p className="mr-auto min-w-0 truncate"><b>{greeting}, {home.name.split(" ")[0]}</b> · {day(home.today)} · Shift: <span className="num">{shift.shift}</span></p>
          <div className="flex items-center gap-3">
            <button onClick={() => setBell(!bell)} aria-label="Announcements">🔔 {hub.announcements.length || ""}</button>
            <button onClick={() => setPage("My Profile")} aria-label="My profile" className="h-9 w-9 rounded-full bg-indigo-600 font-bold text-white">{home.name[0].toUpperCase()}</button>
          </div>
        </div>
        {bell && <div className="px-4 pt-3">{notices}</div>}
        <main className="p-4 pb-24 md:pb-4">
          {message && <p role="alert" className="mb-2 text-rose-700">{message}</p>}
          {pages[page]}
        </main>
      </div>
    </div>
  );
}
