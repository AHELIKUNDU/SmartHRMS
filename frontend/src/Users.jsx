import { useEffect, useState } from "react";
import { api } from "./services/api";

export default function Users() {
  const [users, setUsers] = useState([]);
  const [edit, setEdit] = useState(null);
  const [message, setMessage] = useState("");

  const load = () => api("/users").then(setUsers).catch((e) => setMessage(e.message));
  useEffect(() => { load(); }, []);

  async function send(path, options, done) {
    try {
      await api(path, options);
      setMessage(done);
      setEdit(null);
      load();
    } catch (e) {
      setMessage(e.message);
    }
  }

  function save(e) {
    e.preventDefault();
    const body = JSON.stringify({ email: edit.email, is_active: edit.is_active, password: edit.password || null });
    send(`/users/${edit.id}`, { method: "PATCH", body }, "Saved");
  }

  function remove(u) {
    if (window.confirm(`Permanently delete ${u.email} and their records?`))
      send(`/users/${u.id}`, { method: "DELETE" }, "Deleted");
  }

  const input = "rounded border border-slate-300 px-2 py-1";

  return (
    <section className="mx-auto max-w-4xl p-6">
      <h2 className="text-xl font-semibold">Users</h2>
      {message && <p role="status" className="py-2 text-blue-700">{message}</p>}
      {edit && (
        <form key={edit.id} onSubmit={save} className="flex flex-wrap items-center gap-2 py-3">
          <input className={input} type="email" required aria-label="Email" value={edit.email}
            onChange={(e) => setEdit({ ...edit, email: e.target.value })} />
          <input className={input} type="password" minLength={8} aria-label="New password" placeholder="New password (optional)"
            onChange={(e) => setEdit({ ...edit, password: e.target.value })} />
          <label>
            <input type="checkbox" checked={edit.is_active}
              onChange={(e) => setEdit({ ...edit, is_active: e.target.checked })} /> Active
          </label>
          <button className="rounded bg-blue-700 px-3 py-1 text-white">Save</button>
          <button type="button" onClick={() => setEdit(null)}>Cancel</button>
        </form>
      )}
      <ul className="divide-y divide-slate-200">
        {users.map((u) => (
          <li key={u.id} className="flex justify-between gap-2 py-2">
            <span>{u.email} · {u.role.replace("_", " ")}{u.is_active ? "" : " · inactive"}</span>
            <span className="flex gap-3">
              <button onClick={() => setEdit(u)} className="text-blue-700">Edit</button>
              {u.role !== "super_admin" && <button onClick={() => remove(u)} className="text-red-700">Delete</button>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
