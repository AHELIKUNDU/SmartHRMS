import { useEffect, useRef, useState } from "react";

const ROLES = ["Software Engineer", "Senior Software Engineer", "Tech Lead", "Engineering Manager", "QA Engineer",
  "DevOps Engineer", "Data Analyst", "Data Scientist", "Product Manager", "Project Manager", "UX Designer",
  "Business Analyst", "Sales Executive", "Account Manager", "Marketing Specialist", "HR Business Partner",
  "Recruiter", "Finance Analyst", "Legal Counsel", "IT Support", "Customer Success Manager",
  "Operations Executive", "Department Head", "Director", "Vice President", "Intern"];
const OTHER = "__other";

// Takes the same props as the text box it replaces.
export default function JobRoleSelect({ name, value, defaultValue, onChange, required, className, minLength, maxLength }) {
  const start = value ?? defaultValue ?? "";
  const [choice, setChoice] = useState(!start || ROLES.includes(start) ? start : OTHER);
  const [typed, setTyped] = useState(ROLES.includes(start) ? "" : start);
  const ref = useRef(null);
  const title = choice === OTHER ? typed : choice;

  const clear = () => { setChoice(""); setTyped(""); };
  const sent = useRef(start);
  useEffect(() => {
    if (value === undefined || value === sent.current) return;
    sent.current = value;
    setChoice(!value || ROLES.includes(value) ? value : OTHER);
    setTyped(ROLES.includes(value) ? "" : value);
  }, [value]);
  useEffect(() => {
    const form = ref.current?.form;
    form?.addEventListener("reset", clear);
    return () => form?.removeEventListener("reset", clear);
  }, []);

  function tell(next) {
    sent.current = next;
    onChange?.({ target: { name, value: next } });
  }

  return (
    <>
      <select ref={ref} className={className} required={required} aria-label="Job role" value={choice}
        onChange={(e) => { setChoice(e.target.value); tell(e.target.value === OTHER ? typed : e.target.value); }}>
        <option value="" disabled={required}>Select a job role</option>
        {ROLES.map((r) => <option key={r}>{r}</option>)}
        <option value={OTHER}>Other (type it)</option>
      </select>
      {choice === OTHER && (
        <input className={className} required minLength={minLength ?? 2} maxLength={maxLength ?? 80}
          aria-label="Type the job role" placeholder="Type the job role" value={typed}
          onChange={(e) => { setTyped(e.target.value); tell(e.target.value); }} />
      )}
      {name && <input type="hidden" name={name} value={title} />}
    </>
  );
}
