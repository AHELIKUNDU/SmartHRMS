"""Makes My Orbit the screen that opens after login. Safe to run more than once."""
import re
from pathlib import Path

root = Path(__file__).parent
main = root / "backend/app/main.py"
app = root / "frontend/src/App.jsx"
main_text = main.read_text(encoding="utf-8-sig")
app_text = app.read_text(encoding="utf-8-sig")

if "</header>" not in app_text:
    raise SystemExit("No </header> in App.jsx. Nothing changed; send me App.jsx.")

for name in ("me", "orbit"):
    if not re.search(rf"\b{name}\.router", main_text):
        main_text = (main_text.rstrip() + f"\n\n\nfrom app.api.v1 import {name}  # noqa: E402\n\n"
                     f'app.include_router({name}.router, prefix="/api/v1")\n')
main.write_text(main_text, encoding="utf-8")

# Orbit replaces the earlier "My dashboard" button
app_text = re.sub(r"[^\n]*<MyDashboard />[^\n]*\n?", "", app_text)
app_text = re.sub(r"import MyDashboard[^\n]*\n", "", app_text)
if "Orbit.jsx" not in app_text:
    app_text = 'import Orbit from "./Orbit.jsx";\n' + app_text.replace(
        "</header>", "</header>\n      <Orbit user={user} />", 1)
app.write_text(app_text, encoding="utf-8")
print("My Orbit added")
