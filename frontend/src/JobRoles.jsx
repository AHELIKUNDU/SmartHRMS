import { useEffect, useState } from "react";
import { api } from "./services/api";

const ROLES = ["Software Engineer", "Senior Software Engineer", "Tech Lead", "Engineering Manager", "QA Engineer",
  "DevOps Engineer", "Data Analyst", "Data Scientist", "Product Manager", "Project Manager", "UX Designer",
  "Business Analyst", "Sales Executive", "Account Manager", "Marketing Specialist", "HR Business Partner",
  "Recruiter", "Finance Analyst", "Legal Counsel", "IT Support", "Customer Success Manager",
  "Operations Executive", "Department Head", "Director", "Vice President", "Intern"];
const input = "rounded border border-slate-300 px-2 py-1";

function Row({ person, options, onSave }) {
  const [choice, setChoice] = useState(person.title ?? "");
  const [other, setOther] = useState("");
  const title = choice === "__other" ? other.trim() : choice;
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2">
      <span>{person.email}</span>
      <span className="flex flex-wrap gap-2">
        <select className={input} aria-label={`Designation for ${person.email}`} value={choice}
          onChange={(e) => setChoice(e.target.value)}>
          <option value="" disabled>Select a role</option>
          {options.map((r) => <option key={r}>{r}</option>)}
          <option value="__other">Other…</option>
        </select>
        {choice === "__other" && (
          <input className={input} aria-label="Role name" placeholder="Write the role name"
            maxLength={80} value={other} onChange={(e) => setOther(e.target.value)} />
        )}
        <button disabled={title.length < 2 || title === person.title} onClick={() => onSave(person, title)}
          className="rounded bg-blue-700 px-3 py-1 text-white disabled:opacity-40">Save</button>
      </span>
    </li>
  );
}

export default function JobRoles() {
  const [open, setOpen] = useState(false);
  const [people, setPeople] = useState([]);
  const [message, setMessage] = useState("");
  const load = () => api("/workforce/job-roles").then(setPeople).catch((e) => setMessage(e.message));
  const options = [...new Set([...ROLES, ...people.map((p) => p.title).filter(Boolean)])];

  async function save(person, title) {
    try {
      await api(`/workforce/job-roles/${person.employee_id}`, { method: "PUT", body: JSON.stringify({ title }) });
      setMessage(`${person.email} is now ${title}`);
      await load();
    } catch (e) {
      setMessage(e.message);
    }
  }

  return (
    <section className="mx-auto max-w-4xl px-6 pt-4">
      <button onClick={() => { if (!open) load(); setOpen(!open); }} className="font-semibold text-blue-700">
        {open ? "Hide designations" : "Manage designations"}
      </button>
      {message && <p role="status" className="py-1 text-green-700">{message}</p>}
      {open && (
        <ul className="divide-y divide-slate-200">
          {people.map((p) => <Row key={`${p.employee_id}-${p.title}`} person={p} options={options} onSave={save} />)}
        </ul>
      )}
    </section>
  );
}
