from datetime import date, datetime, timedelta, timezone
from enum import Enum

from fastapi import APIRouter, Depends
from sqlalchemy import Date, DateTime, MetaData, String, select
from sqlalchemy.orm import Session

from app.core.permissions import current_user
from app.database.connection import get_db
from app.models import Employee, User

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


@router.get("/home")
def home(db: Session = Depends(get_db), user: User = Depends(current_user)):
    employee = db.scalar(select(Employee).where(Employee.user_id == user.id))
    meta = MetaData()
    meta.reflect(bind=db.connection())
    today = datetime.now(timezone(timedelta(hours=5, minutes=30))).date()
    holidays = read_holidays(db, meta)
    off = {h["date"] for h in holidays}
    kinds = allowance()
    leave = approved_leave(db, meta, employee.id, kinds) if employee else []
    used = dict.fromkeys(kinds, 0)
    leave_days = []
    for kind, start, end in leave:
        day = start
        while day <= end:
            if day.weekday() < 5 and day not in off:
                leave_days.append(day)
                if day.year == today.year:
                    used[kind] += 1
            day += timedelta(days=1)
    balances = [{"type": k.title(), "total": v, "used": used[k], "left": v - used[k]}
                for k, v in kinds.items()] if employee else []
    return {"name": display_name(employee, user), "has_profile": bool(employee), "today": today,
            "holidays": holidays, "balances": balances, "leave_days": leave_days}
