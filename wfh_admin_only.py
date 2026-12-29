from pathlib import Path

path = Path("backend/app/api/v1/locations.py")
text = path.read_text(encoding="utf-8-sig")
changes = [
    ("and user.role != Role.EMPLOYEE}", "and user.role in ADMINS}"),
    ("        if me and user.role == Role.MANAGER:\n            visible = or_(visible, Employee.manager_id == me.id)\n", ""),
    ('    is_manager = user.role == Role.MANAGER and me and employee.manager_id == me.id\n', ""),
    ("    me = profile(db, user)\n    if employee.user_id", "    if employee.user_id"),
    ("not (user.role in ADMINS or is_manager):", "user.role not in ADMINS:"),
    ("from sqlalchemy import or_, select", "from sqlalchemy import select"),
]
for old, new in changes:
    if old not in text:
        raise SystemExit("Nothing changed. Could not find: " + old)
    text = text.replace(old, new)
path.write_text(text, encoding="utf-8")
print("Only HR and super admin can approve work from home")
