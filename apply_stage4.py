from pathlib import Path

app = Path("frontend/src/App.jsx")
text = app.read_text(encoding="utf-8")
if "Employees" not in text:
    old = '<Departments canEdit={["super_admin", "hr_admin"].includes(user.role)} />'
    if old not in text:
        raise SystemExit("App.jsx has changed; send it to me")
    new = """{user.role !== "employee" && (
        <nav className="flex gap-4 px-4 pt-3 text-blue-700">
          <button onClick={() => setPage("departments")}>Departments</button>
          <button onClick={() => setPage("employees")}>Employees</button>
        </nav>
      )}
      {page === "employees" && user.role !== "employee"
        ? <Employees canEdit={["super_admin", "hr_admin"].includes(user.role)} />
        : """ + old + "}"
    text = text.replace(old, new)
    text = text.replace('import Departments from "./Departments.jsx";',
        'import Departments from "./Departments.jsx";\nimport Employees from "./Employees.jsx";')
    text = text.replace('const [user, setUser] = useState(null);',
        'const [user, setUser] = useState(null);\n  const [page, setPage] = useState("departments");')
    app.write_text(text, encoding="utf-8")
print("Stage 4 applied")
