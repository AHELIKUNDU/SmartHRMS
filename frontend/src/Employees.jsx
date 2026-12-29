import JobRoleSelect from "./JobRoleSelect.jsx";
import { useEffect, useState } from "react";
import { api } from "./services/api";

const input = "rounded border border-slate-300 px-3 py-2";

export default function Employees({ canEdit }) {
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");

  const load = () =>
    api("/employees").then(setEmployees).catch((e) => setError(e.message));

  useEffect(() => {
    load();
    api("/departments").then(setDepartments).catch((e) => setError(e.message));
  }, []);

  async function send(path, method, data) {
    setError("");
    try {
      await api(path, { method, body: JSON.stringify(data) });
      await load();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  }

  async function save(e) {
    e.preventDefault();
    const form = e.target;
    const data = Object.fromEntries(new FormData(form));
    data.department_id = Number(data.department_id);
    data.manager_id = data.manager_id ? Number(data.manager_id) : null;
    const ok = editing
      ? await send(`/employees/${editing.id}`, "PUT", { ...data, is_active: editing.is_active })
      : await send("/employees", "POST", data);
    if (ok) {
      form.reset();
      setEditing(null);
    }
  }

  return (
    <main className="mx-auto max-w-4xl p-6">
      <h1 className="text-2xl font-semibold">Employees</h1>
      {canEdit && (
        <form key={editing?.id ?? "new"} onSubmit={save} className="mt-4 grid gap-2 sm:grid-cols-2">
          <input className={input} name="full_name" aria-label="Full name" placeholder="Full name" defaultValue={editing?.full_name} required />
          <JobRoleSelect className={input} name="designation" aria-label="Designation" placeholder="Designation" defaultValue={editing?.designation} required />
          <select className={input} name="department_id" aria-label="Department" defaultValue={editing?.department_id ?? ""} required>
            <option value="" disabled>Choose department</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <select className={input} name="manager_id" aria-label="Manager" defaultValue={editing?.manager_id ?? ""}>
            <option value="">No manager</option>
            {employees
              .filter((m) => m.role === "manager" && m.is_active && m.id !== editing?.id)
              .map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}
          </select>
          {!editing && (
            <>
              <input className={input} name="email" type="email" aria-label="Email" placeholder="Email" required />
              <input className={input} name="password" type="password" autoComplete="new-password" minLength={8} aria-label="Temporary password" placeholder="Temporary password" required />
              <select className={input} name="role" aria-label="Role">
                <option value="employee">Employee</option>
                <option value="manager">Manager</option>
              </select>
            </>
          )}
          <button className="rounded bg-blue-700 px-4 py-2 text-white">{editing ? "Save changes" : "Add employee"}</button>
          {editing && <button type="button" onClick={() => setEditing(null)}>Cancel</button>}
        </form>
      )}
      {error && <p role="alert" className="mt-3 text-red-700">{error}</p>}
      <ul className="mt-4 divide-y divide-slate-200">
        {employees.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <span>
              {p.employee_code} · {p.full_name} · {p.designation}, {p.department_name} ({p.role})
              {!p.is_active && " · inactive"}
            </span>
            {canEdit && (
              <span className="flex gap-3 text-blue-700">
                <button onClick={() => setEditing(p)}>Edit</button>
                <button onClick={() => send(`/employees/${p.id}`, "PUT", { ...p, is_active: !p.is_active })}>
                  {p.is_active ? "Deactivate" : "Activate"}
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
