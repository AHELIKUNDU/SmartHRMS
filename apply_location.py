from pathlib import Path

p = Path("backend/app/api/v1/attendance.py")
s = p.read_text(encoding="utf-8")
if "check_location" not in s:
    s = s.replace("def clock_in(db", "def clock_in(where: Position, db", 1)
    s = s.replace("    session = AttendanceSession(employee_id=employee.id)",
                  "    check_location(db, employee.id, where)\n    session = AttendanceSession(employee_id=employee.id)", 1)
    s = s.replace("router = APIRouter", "from app.services.location_check import Position, check_location\n\nrouter = APIRouter", 1)
    assert "where: Position" in s and "check_location(db" in s, "attendance.py has changed"
    p.write_text(s, encoding="utf-8")
print("Location check applied")
