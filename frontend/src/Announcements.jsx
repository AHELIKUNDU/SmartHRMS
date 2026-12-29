import { useEffect, useState } from "react";
import { api } from "./services/api";

const input = "w-full rounded-lg border border-slate-200 px-3 py-2";

export default function Announcements() {
  const [posts, setPosts] = useState([]);
  const [message, setMessage] = useState("");
  const load = () => api("/hub").then((d) => setPosts(d.announcements)).catch((e) => setMessage(e.message));
  useEffect(() => { load(); }, []);

  async function send(path, options, form) {
    try {
      await api(path, options);
      form?.reset();
      setMessage("Saved");
      load();
    } catch (e) {
      setMessage(e.message);
    }
  }

  function publish(e) {
    e.preventDefault();
    const body = JSON.stringify(Object.fromEntries(new FormData(e.target)));
    send("/hub/announcements", { method: "POST", body }, e.target);
  }

  return (
    <section className="mx-auto max-w-4xl space-y-2 px-6 pt-4">
      <h2 className="text-xl font-semibold">General announcements</h2>
      <form onSubmit={publish} className="space-y-2">
        <input className={input} name="title" placeholder="Title" required minLength={3} maxLength={120} />
        <textarea className={input} name="body" placeholder="Message" required minLength={3} maxLength={1000} />
        <button className="rounded-lg bg-indigo-600 px-4 py-2 text-white">Publish</button>
      </form>
      {message && <p role="status" className="text-indigo-700">{message}</p>}
      {posts.map((p) => (
        <div key={p.id} className="flex justify-between gap-3 border-b border-slate-200 py-2">
          <span><b>{p.title}</b> · {p.body}</span>
          <button onClick={() => window.confirm("Delete this announcement?") && send(`/hub/announcements/${p.id}`, { method: "DELETE" })} className="text-rose-700">Delete</button>
        </div>
      ))}
    </section>
  );
}
