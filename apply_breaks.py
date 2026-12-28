"""Adds the break system. Safe to run more than once."""
import re
from pathlib import Path

root = Path(__file__).parent
main = root / "backend/app/main.py"
engine = root / "backend/app/services/attendance_engine.py"
main_text = main.read_text(encoding="utf-8-sig")
engine_text = engine.read_text(encoding="utf-8-sig")

OLD = 'if approval and session.pending_reason == "INACTIVITY":'
NEW = 'if approval and (session.pending_reason == "INACTIVITY" or approval.kind == "BREAK"):'

if not re.search(r"\borbit\.router", main_text):
    raise SystemExit("Install My Orbit first (apply_orbit.py). Nothing changed.")
if OLD not in engine_text and NEW not in engine_text:
    raise SystemExit("attendance_engine.py looks different. Nothing changed; send me that file.")

engine.write_text(engine_text.replace(OLD, NEW), encoding="utf-8")
if not re.search(r"\bbreaks\.router", main_text):
    main.write_text(main_text.rstrip() + "\n\n\nfrom app.api.v1 import breaks  # noqa: E402\n\n"
                    'app.include_router(breaks.router, prefix="/api/v1")\n', encoding="utf-8")
print("Break system added")
