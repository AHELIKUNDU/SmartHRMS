from pathlib import Path

changes = {
    "backend/app/services/policy.py": [("time(10, 0)", "time(9, 30)"), ("time(18, 0)", "time(18, 30)")],
    "backend/app/api/v1/breaks.py": [("time(10, 0)", "time(9, 30)"), ("time(18, 0)", "time(18, 30)")],
    "frontend/src/Orbit.jsx": [("10:00 AM to 6:00 PM", "9:30 AM to 6:30 PM")],
}
for name, pairs in changes.items():
    path = Path(name)
    text = path.read_text(encoding="utf-8-sig")
    for old, new in pairs:
        text = text.replace(old, new)
    path.write_text(text, encoding="utf-8")
    print("Updated", name)
