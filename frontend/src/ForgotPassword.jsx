import { useState } from "react";
import { api } from "./services/api";

const input = "w-full rounded border border-slate-300 px-3 py-2";
const button = "w-full rounded bg-blue-700 py-2 text-white disabled:opacity-50";

export default function ForgotPassword() {
  const [step, setStep] = useState("closed");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(path, body, next) {
    setBusy(true);
    setMessage("");
    try {
      const data = await api(`/password/${path}`, { method: "POST", body: JSON.stringify(body) });
      setMessage(data.message);
      setStep(next);
    } catch (e) {
      setMessage(e.message);
    }
    setBusy(false);
  }

  function requestCode(e) {
    e.preventDefault();
    send("forgot", { email }, "code");
  }

  function reset(e) {
    e.preventDefault();
    const { code, new_password, repeat } = Object.fromEntries(new FormData(e.target));
    if (new_password !== repeat) return setMessage("The passwords don't match");
    send("reset", { email, code, new_password }, "done");
  }

  return (
    <div className="mx-auto max-w-sm space-y-3 px-6">
      {step === "closed" && <button onClick={() => setStep("email")} className="text-blue-700">Forgot password?</button>}
      {step === "email" && (
        <form onSubmit={requestCode} className="space-y-3">
          <input className={input} type="email" required placeholder="Your account email" aria-label="Account email"
            value={email} onChange={(e) => setEmail(e.target.value)} />
          <button className={button} disabled={busy}>Email me a code</button>
        </form>
      )}
      {step === "code" && (
        <form onSubmit={reset} className="space-y-3">
          <input className={input} name="code" required placeholder="Code from the email" aria-label="Reset code" autoComplete="one-time-code" />
          <input className={input} name="new_password" type="password" minLength={8} required placeholder="New password (8+ characters)" aria-label="New password" />
          <input className={input} name="repeat" type="password" minLength={8} required placeholder="Repeat new password" aria-label="Repeat new password" />
          <button className={button} disabled={busy}>Reset password</button>
          <button type="button" onClick={() => setStep("email")} className="text-blue-700">Request another code</button>
        </form>
      )}
      {message && <p role="status" className="text-blue-700">{message}</p>}
    </div>
  );
}
