"""Adds the Users screen to main.py and App.jsx. Safe to run more than once."""
from pathlib import Path

root = Path(__file__).parent
main = root / "backend/app/main.py"
app = root / "frontend/src/App.jsx"
main_text = main.read_text(encoding="utf-8-sig")
app_text = app.read_text(encoding="utf-8-sig")

if "</header>" not in app_text:
    raise SystemExit("No </header> in App.jsx. Nothing changed; send me App.jsx.")

if "users.router" not in main_text:
    main_text = (main_text.rstrip() + "\n\n\nfrom app.api.v1 import users  # noqa: E402\n\n"
                 'app.include_router(users.router, prefix="/api/v1")\n')
    main.write_text(main_text, encoding="utf-8")

if "Users.jsx" not in app_text:
    app_text = 'import Users from "./Users.jsx";\n' + app_text.replace(
        "</header>", '</header>\n      {user.role === "super_admin" && <Users />}', 1)
    app.write_text(app_text, encoding="utf-8")

print("Users screen added")
