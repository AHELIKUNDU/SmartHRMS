import { useEffect, useState } from "react";
import { api } from "./services/api";

export default function Departments({ canEdit }) {
  const [departments, setDepartments] = useState([]);
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  const load = () =>
    api("/departments").then(setDepartments).catch((e) => setError(e.message));

  useEffect(() => { load(); }, []);

  async function add(e) {
    e.preventDefault();
    setError("");
    try {
      await api("/departments", { method: "POST", body: JSON.stringify({ name }) });
      setName("");
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="mx-auto max-w-lg p-6 text-slate-900">
      <h1 className="text-2xl font-semibold">SmartHRMS departments</h1>
      {canEdit && <form onSubmit={add} className="mt-4 flex gap-2">
        <input
          className="flex-1 rounded border border-slate-300 px-3 py-2"
          aria-label="Department name"
          placeholder="Department name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <button className="rounded bg-blue-700 px-4 py-2 text-white">Add department</button>
      </form>}
      {error && <p role="alert" className="mt-3 text-red-700">{error}</p>}
      <ul className="mt-4 divide-y divide-slate-200">
        {departments.map((d) => <li key={d.id} className="py-2">{d.name}</li>)}
      </ul>
    </main>
  );
}
