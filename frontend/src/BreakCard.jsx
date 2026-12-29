import { useEffect, useState } from "react";
import { api } from "./services/api";

const hm = (mins) => `${Math.floor(mins / 60)}h ${mins % 60}m`;

function Clock() {
  const [time, setTime] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  return <p className="mb-3 text-3xl font-bold tabular-nums">{time.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true }).toUpperCase()}</p>;
}
export default function BreakCard() {
  const [data, setData] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [message, setMessage] = useState("");

  useEffect(() => {
    const load = () => {
      setNow(Date.now());
      api("/breaks/today").then(setData).catch((e) => setMessage(e.message));
    };
    load();
    const refresh = setInterval(load, 30000);
    return () => clearInterval(refresh);
  }, []);

  if (!data) return message ? <p role="alert" className="text-red-700">{message}</p> : null;

  const today = new Date(now);
  const halfDay = today.getDay() === 6 && today.getDate() <= 28;
  const start = new Date(now).setHours(10, 0, 0, 0);
  const end = new Date(now).setHours(halfDay ? 15 : 18, 0, 0, 0);
  const passed = Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100));
  const notes = [
    data.late_minutes && `Late by ${hm(data.late_minutes)}`,
    data.early_minutes && `Left ${hm(data.early_minutes)} early`,
    data.overtime_minutes && `Overtime ${hm(data.overtime_minutes)}`,
  ].filter(Boolean);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <Clock />
      <div className="h-3 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full bg-amber-500" style={{ width: `${passed}%` }} />
      </div>
      <div className="mt-1 flex justify-between text-xs text-slate-500">
        <span>10 AM</span>
        <span>{halfDay ? "3 PM" : "6 PM"}</span>
      </div>
      {notes.length > 0 && <p className="mt-2 text-sm font-semibold text-slate-700">{notes.join(" · ")}</p>}
    </div>
  );
}