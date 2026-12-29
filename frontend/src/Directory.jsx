import { useEffect, useState } from "react";
import { api } from "./services/api";

const input = "w-full rounded-lg border border-slate-200 bg-white px-3 py-2";
const LABEL = { ONBOARDING: "Onboarding", ACTIVE: "Active", NOTICE: "On notice", EXITED: "Exited" };
const BADGE = { ONBOARDING: "bg-sky-100 text-sky-800", ACTIVE: "bg-emerald-100 text-emerald-800",
  NOTICE: "bg-amber-100 text-amber-800", EXITED: "bg-rose-100 text-rose-800" };

export default function Directory() {
  const [data, setData] = useState(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [draft, setDraft] = useState(null);
  const [message, setMessage] = useState("");

  const load = () => api("/directory").then(setData).catch((e) => setMessage(e.message));
  useEffect(() => { load(); }, []);

  if (!data) return <p>{message || "Loading directory…"}</p>;
  const found = data.people.filter((p) => (!status || p.status === status) &&
    `${p.name} ${p.email} ${p.title}`.toLowerCase().includes(search.toLowerCase()));
  const set = (key, value) => setDraft({ ...draft, [key]: value });
  const tick = (item) => set("checklist", draft.checklist.includes(item)
    ? draft.checklist.filter((i) => i !== item) : [...draft.checklist, item]);

  async function save() {
    if (draft.status === "EXITED" && !window.confirm(`Remove ${draft.name}'s access?`)) return;
    const { manager_id, shift, status: state, checklist } = draft;
    try {
      await api(`/directory/${draft.id}`, { method: "PUT", body: JSON.stringify({ manager_id, shift, status: state, checklist }) });
      setMessage(`${draft.name} updated`);
      setDraft(null);
      load();
    } catch (e) {
      setMessage(e.message);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <input className={`${input} max-w-sm`} placeholder="Search name, email or designation" aria-label="Search" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className={`${input} max-w-44`} aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {Object.entries(LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      {message && <p role="status" className="text-indigo-700">{message}</p>}
      <div className="rounded-xl border border-slate-200 bg-white">
        {found.length === 0 && <p className="p-4 text-slate-500">No one matches.</p>}
        {found.map((p) => (
          <button key={p.id} onClick={() => { setMessage(""); setDraft(p); }} className="flex w-full items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 text-left hover:bg-slate-50">
            <span><b>{p.name}</b><br /><span className="text-sm text-slate-500">{p.title || p.role.replace("_", " ")} · {p.email}</span></span>
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${BADGE[p.status]}`}>{LABEL[p.status]}</span>
          </button>
        ))}
      </div>

      {draft && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40" onClick={() => setDraft(null)}>
          <div className="h-full w-full max-w-md space-y-3 overflow-y-auto bg-white p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between">
              <h3 className="text-xl font-bold">{draft.name}</h3>
              <button onClick={() => setDraft(null)} aria-label="Close">✕</button>
            </div>
            <p className="text-sm text-slate-500">{draft.email}<br />{draft.title || "No designation set"} · {draft.phone || "No phone"}</p>
            <label className="block text-sm">Manager
              <select className={input} value={draft.manager_id ?? ""} onChange={(e) => set("manager_id", e.target.value ? Number(e.target.value) : null)}>
                <option value="">None</option>
                {data.managers.filter((m) => m.id !== draft.id).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </label>
            <label className="block text-sm">Shift
              <select className={input} value={draft.shift} onChange={(e) => set("shift", e.target.value)}>
                {data.shifts.map((s) => <option key={s.name} value={s.name}>{s.name} ({s.hours})</option>)}
              </select>
            </label>
            <label className="block text-sm">Status
              <select className={input} value={draft.status} onChange={(e) => set("status", e.target.value)}>
                {Object.entries(LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            {data.checklists[draft.status] && (
              <fieldset className="space-y-1">
                <legend className="font-semibold">{draft.status === "NOTICE" ? "Offboarding" : "Onboarding"} checklist</legend>
                {data.checklists[draft.status].map((item) => (
                  <label key={item} className="flex gap-2"><input type="checkbox" checked={draft.checklist.includes(item)} onChange={() => tick(item)} />{item}</label>
                ))}
              </fieldset>
            )}
            <button onClick={save} className="w-full rounded-lg bg-indigo-600 py-2 font-semibold text-white">Save changes</button>
            {message && <p role="alert" className="text-rose-700">{message}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
