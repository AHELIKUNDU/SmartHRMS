from datetime import date, datetime, timedelta, timezone
from enum import Enum

from fastapi import APIRouter, Depends
from sqlalchemy import Date, DateTime, MetaData, String, select
from sqlalchemy.orm import Session

from app.core.permissions import current_user, require_roles
from app.database.connection import get_db
from app.models import ApprovedTime, AttendanceSession, Employee, Role, User
from app.services import policy

router = APIRouter(prefix="/orbit", tags=["orbit"])


def display_name(employee, user) -> str:
    for field in ("full_name", "name"):
        if getattr(employee, field, None):
            return getattr(employee, field)
    parts = [getattr(employee, f, None) for f in ("first_name", "last_name")]
    return " ".join(p for p in parts if p) or user.email.split("@")[0].title()


def allowance() -> dict:
    try:
        from app.api.v1.leaves import ALLOWANCE
        return {str(getattr(k, "value", k)).upper(): v for k, v in ALLOWANCE.items()}
    except ImportError:
        return {}


def read_holidays(db, meta) -> list:
    for table in meta.tables.values():
        if "holiday" not in table.name:
            continue
        days = [c for c in table.columns if isinstance(c.type, Date) and not isinstance(c.type, DateTime)]
        names = [c for c in table.columns if isinstance(c.type, String)]
        if days and names:
            rows = db.execute(select(days[0], names[0]).order_by(days[0])).all()
            return [{"date": d, "name": n} for d, n in rows]
    return []


def approved_leave(db, meta, employee_id, kinds) -> list:
    """(kind, start, end) of approved leave, matched by the values in each row."""
    found = []
    for table in meta.tables.values():
        if "leave" not in table.name or "employee_id" not in table.c:
            continue
        for row in db.execute(select(table).where(table.c.employee_id == employee_id)):
            values = list(row._mapping.values())
            words = {str(v.value if isinstance(v, Enum) else v).upper() for v in values}
            dates = sorted(v for v in values if isinstance(v, date) and not isinstance(v, datetime))
            kind = next((k for k in kinds if k in words), None)
            if kind and dates and "APPROVED" in words:
                found.append((kind, dates[0], dates[-1]))
    return found


def attendance_days(db, employee_id, today, holidays, on_leave) -> list:
    since = datetime.combine(policy.POLICY_START, datetime.min.time(), policy.IST)
    sessions = db.scalars(select(AttendanceSession).where(
        AttendanceSession.employee_id == employee_id,
        AttendanceSession.clock_in >= since.astimezone(timezone.utc))
        .order_by(AttendanceSession.clock_in)).all()
    # only an approved meeting counts as prior notice
    notices = db.scalars(select(ApprovedTime).where(
        ApprovedTime.employee_id == employee_id, ApprovedTime.kind == "MEETING")).all()
    grouped = {}
    for s in sessions:
        grouped.setdefault(s.clock_in.astimezone(policy.IST).date(), []).append(s)

    def noticed(moment):
        return any(n.start_time <= moment <= n.end_time for n in notices)

    days = []
    for day, mine in grouped.items():
        if policy.is_off(day, holidays) or day in on_leave or day > today:
            continue
        last = None if any(s.clock_out is None for s in mine) else max(s.clock_out for s in mine)
        start = datetime.combine(day, policy.SHIFT_START, policy.IST)
        days.append({"date": day, "first_in": mine[0].clock_in, "last_out": last,
                     "late_notice": noticed(start), "early_notice": bool(last) and noticed(last)})
    return days


def account(db, meta, employee, today, holidays):
    """Leave balances after the sandwich rule and late-coming deductions."""
    kinds = allowance()
    charged = policy.charged_leave(approved_leave(db, meta, employee.id, kinds), holidays)
    marks = policy.attendance_marks(
        attendance_days(db, employee.id, today, holidays, charged), today)
    used = dict.fromkeys(kinds, 0.0)
    for day, kind in charged.items():
        if day.year == today.year:
            used[kind] += 1
    late, unpaid = dict.fromkeys(kinds, 0.0), 0.0
    for event in marks:
        if event["date"].year != today.year or not event["deduct"]:
            continue
        # casual first, then earned, otherwise loss of pay
        source = next((k for k in ("CASUAL", "EARNED")
                       if k in kinds and kinds[k] - used[k] - late[k] >= event["deduct"]), None)
        if source:
            late[source] += event["deduct"]
        else:
            unpaid += event["deduct"]
    balances = [{"type": k.title(), "total": v, "used": used[k] + late[k], "late": late[k],
                 "left": v - used[k] - late[k]} for k, v in kinds.items()]
    month = [e for e in marks if (e["date"].year, e["date"].month) == (today.year, today.month)]
    return balances, charged, month, unpaid


def context(db):
    meta = MetaData()
    meta.reflect(bind=db.connection())
    today = datetime.now(policy.IST).date()
    return meta, today, read_holidays(db, meta)


@router.get("/home")
def home(db: Session = Depends(get_db), user: User = Depends(current_user)):
    employee = db.scalar(select(Employee).where(Employee.user_id == user.id))
    meta, today, holidays = context(db)
    balances, leave_days, marks, unpaid = [], [], [], 0.0
    if employee:
        off = {h["date"] for h in holidays}
        balances, charged, marks, unpaid = account(db, meta, employee, today, off)
        leave_days = sorted(charged)
    return {"name": display_name(employee, user), "has_profile": bool(employee), "today": today,
            "holidays": holidays, "balances": balances, "leave_days": leave_days,
            "marks": marks, "unpaid_days": unpaid}


@router.get("/policy-report")
def policy_report(db: Session = Depends(get_db),
                  user: User = Depends(require_roles(Role.SUPER_ADMIN, Role.HR_ADMIN))):
    meta, today, holidays = context(db)
    off = {h["date"] for h in holidays}
    rows = db.execute(select(Employee, User).join(User, User.id == Employee.user_id)
                      .where(User.is_active)).all()
    report = []
    for employee, person in rows:
        _, _, marks, unpaid = account(db, meta, employee, today, off)
        report.append({"name": display_name(employee, person),
                       "late_marks": sum("late mark" in e["what"] for e in marks),
                       "half_days": sum(e["what"].startswith("Half-day") for e in marks),
                       "deducted": sum(e["deduct"] for e in marks), "unpaid": unpaid})
    return sorted(report, key=lambda r: -r["deducted"])
