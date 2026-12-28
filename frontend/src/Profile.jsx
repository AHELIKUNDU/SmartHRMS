import { useState } from "react";
import { api } from "./services/api";

const input = "w-full rounded border border-slate-300 px-3 py-2";
const button = "rounded bg-blue-700 px-4 py-2 text-white";

export default function Profile() {
  const [contact, setContact] = useState(null);
  const [message, setMessage] = useState("");

  function toggle() {
    setMessage("");
    if (contact) return setContact(null);
    api("/profile").then(setContact).catch((e) => setMessage(e.message));
  }

  async function save(e) {
    e.preventDefault();
    try {
      await api("/profile", { method: "PUT", body: JSON.stringify(contact) });
      setMessage("Contact details saved");
    } catch (err) {
      setMessage(err.message);
    }
  }

  async function changePassword(e) {
    e.preventDefault();
    const form = e.target;
    const { current_password, new_password, repeat } = Object.fromEntries(new FormData(form));
    if (new_password !== repeat) return setMessage("The new passwords don't match");
    try {
      await api("/profile/password", { method: "POST", body: JSON.stringify({ current_password, new_password }) });
      form.reset();
      setMessage("Password changed");
    } catch (err) {
      setMessage(err.message);
    }
  }

  const field = (name, label, max) => (
    <label className="block text-sm">{label}
      <input className={input} maxLength={max} value={contact[name]}
        onChange={(e) => setContact({ ...contact, [name]: e.target.value })} />
    </label>
  );

  return (
    <section className="mx-auto max-w-4xl px-6 pt-4">
      <button onClick={toggle} className="font-semibold text-blue-700">{contact ? "Hide my profile" : "My profile"}</button>
      {message && <p role="status" className="py-1 text-blue-700">{message}</p>}
      {contact && (
        <div className="grid gap-6 pt-3 sm:grid-cols-2">
          <form onSubmit={save} className="space-y-2">
            <h3 className="font-semibold">Contact details</h3>
            {field("phone", "Phone", 20)}
            {field("address", "Address", 255)}
            {field("emergency_contact", "Emergency contact", 100)}
            <button className={button}>Save details</button>
          </form>
          <form onSubmit={changePassword} className="space-y-2">
            <h3 className="font-semibold">Change password</h3>
            <input className={input} name="current_password" type="password" placeholder="Current password" aria-label="Current password" required />
            <input className={input} name="new_password" type="password" placeholder="New password (8+ characters)" aria-label="New password" minLength={8} required />
            <input className={input} name="repeat" type="password" placeholder="Repeat new password" aria-label="Repeat new password" minLength={8} required />
            <button className={button}>Change password</button>
          </form>
        </div>
      )}
    </section>
  );
}
