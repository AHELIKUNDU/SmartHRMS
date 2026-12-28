"""Wires My dashboard into the project. Safe to run more than once."""
from pathlib import Path

root = Path(__file__).parent
main = root / "backend/app/main.py"
app = root / "frontend/src/App.jsx"
main_text = main.read_text(encoding="utf-8-sig")
app_text = app.read_text(encoding="utf-8-sig")

if "</header>" not in app_text:
    raise SystemExit("No </header> in App.jsx. Nothing changed; send me App.jsx.")

if "me.router" not in main_text:
    main.write_text(main_text.rstrip() + "\n\n\nfrom app.api.v1 import me  # noqa: E402\n\n"
                    'app.include_router(me.router, prefix="/api/v1")\n', encoding="utf-8")

if "MyDashboard.jsx" not in app_text:
    app_text = app_text.replace(
        "</header>", '</header>\n      {user.role !== "super_admin" && <MyDashboard />}', 1)
    app.write_text('import MyDashboard from "./MyDashboard.jsx";\n' + app_text, encoding="utf-8")

print("My dashboard added")
