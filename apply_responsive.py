import re
from pathlib import Path

path = Path("frontend/src/EmployeeHub.jsx")
text = path.read_text(encoding="utf-8-sig")
if "setMenu" in text:
    raise SystemExit("Already applied")


def swap(old, new):
    global text
    if old not in text:
        raise SystemExit("Nothing changed. Could not find: " + old)
    text = text.replace(old, new)


SIDEBAR = """{menu && <button aria-label="Close menu" onClick={() => setMenu(false)} className="fixed inset-0 z-20 bg-black/40 md:hidden" />}
      <aside className={`${menu ? "flex" : "hidden"} fixed inset-y-0 left-0 z-30 w-56 shrink-0 flex-col gap-1 overflow-y-auto border-r border-slate-200 bg-white p-3 md:static md:flex md:w-16 md:px-2 xl:w-[220px] xl:px-3`}>
        <p className="py-2 text-lg font-bold text-indigo-600">🪐 <span className="md:hidden xl:inline">My Orbit</span></p>
        {NAV.map((n, i) => (
          <button key={n} title={n} aria-label={n} onClick={() => { setPage(n); setMessage(""); setMenu(false); }} className={`rounded-lg px-3 py-2 text-left ${page === n ? "bg-indigo-600 font-semibold text-white" : "hover:bg-slate-100"}`}>
            {["🏠", "🕘", "🌴", "🧾", "👤", "👥"][i]} <span className="md:hidden xl:inline">{n}</span>
          </button>
        ))}
        {user.role === "manager" && <button title="Team approvals" aria-label="Team approvals" onClick={() => { setMenu(false); goTo("requests"); }} className="rounded-lg px-3 py-2 text-left hover:bg-slate-100">✅ <span className="md:hidden xl:inline">Team approvals</span></button>}
        <button title="Log out" aria-label="Log out" onClick={() => { sessionStorage.removeItem("token"); window.location.reload(); }} className="rounded-lg px-3 py-2 text-left text-rose-600">🚪 <span className="md:hidden xl:inline">Log out</span></button>
      </aside>"""

swap("const [bell, setBell] = useState(false);",
     "const [bell, setBell] = useState(false);\n  const [menu, setMenu] = useState(false);")
swap("flex flex-col overflow-y-auto bg-slate-50 md:flex-row md:overflow-hidden", "flex overflow-hidden bg-slate-50")
text, found = re.subn(r"<aside.*?</aside>", lambda m: SIDEBAR, text, flags=re.S)
if found != 1:
    raise SystemExit("Nothing changed. Could not find the sidebar")
swap('"flex-1 md:overflow-y-auto"', '"min-w-0 flex-1 overflow-y-auto"')
swap('<p className="truncate"><b>{greeting}',
     '<button aria-label="Open menu" onClick={() => setMenu(true)} className="text-2xl md:hidden">☰</button>\n'
     '          <p className="mr-auto min-w-0 truncate"><b>{greeting}')
swap('<main className="p-4">', '<main className="p-4 pb-24 md:pb-4">')
swap("className={`rounded-xl px-10 py-4", "className={`fixed inset-x-4 bottom-4 z-10 md:static rounded-xl px-10 py-4")
swap("lg:grid-cols-12", "xl:grid-cols-12")
swap("lg:col-span-", "xl:col-span-")
path.write_text(text, encoding="utf-8")
print("Dashboard is now responsive")
