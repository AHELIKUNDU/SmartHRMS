from datetime import date, datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.api.v1.attendance import my_employee
from app.core.permissions import current_user, require_roles
from app.database.connection import get_db
from app.services.calendar_rules import day_type
from app.models import AuditLog, Employee, Holiday, Leave, Role, User

router = APIRouter(prefix="/leaves", tags=["leaves"])
ADMINS = (Role.SUPER_ADMIN, Role.HR_ADMIN)
ALLOWANCE = {"CASUAL": 12, "SICK": 10, "EARNED": 15}  # days per year
IST = timezone(timedelta(hours=5, minutes=30))


class LeaveIn(BaseModel):
    kind: Literal["CASUAL", "SICK", "EARNED"]
    start_date: date
    end_date: date
    reason: str = Field(min_length=3, max_length=300)


class Decision(BaseModel):
    approve: bool


class HolidayIn(BaseModel):
    day: date
    name: str = Field(min_length=2, max_length=100)


def today():
    return datetime.now(IST).date()


def working_days(db, start, end):
    holidays = set(db.scalars(select(Holiday.day).where(Holiday.day.between(start, end))))
    days = (start + timedelta(n) for n in range((end - start).days + 1))
    return sum(1 for d in days if day_type(d) != "OFF" and d not in holidays)


@router.post("", status_code=201)
def apply(data: LeaveIn, db: Session = Depends(get_db),
          employee: Employee = Depends(my_employee)):
    if data.end_date < data.start_date or data.start_date.year != data.end_date.year:
        raise HTTPException(400, "Choose an end date after the start date, in the same year")
    db.get(Employee, employee.id, with_for_update=True)  # one application at a time
    mine = (Leave.employee_id == employee.id, Leave.status.in_(["PENDING", "APPROVED"]))
    if db.scalar(select(Leave.id).where(*mine, Leave.start_date <= data.end_date,
                                        Leave.end_date >= data.start_date).limit(1)):
        raise HTTPException(409, "You already have leave on those dates")
    days = working_days(db, data.start_date, data.end_date)
    if not days:
        raise HTTPException(400, "Those dates are all weekends or holidays")
    used = db.scalar(select(func.coalesce(func.sum(Leave.days), 0)).where(
        *mine, Leave.kind == data.kind,
        Leave.start_date.between(date(data.start_date.year, 1, 1),
                                 date(data.start_date.year, 12, 31))))
    if used + days > ALLOWANCE[data.kind]:
        raise HTTPException(400, f"Only {ALLOWANCE[data.kind] - used} days left")
    db.add(Leave(employee_id=employee.id, days=days, **data.model_dump()))
    db.commit()
    return {"days": days}


@router.get("")
def overview(db: Session = Depends(get_db), user: User = Depends(current_user)):
    me = db.scalar(select(Employee).where(Employee.user_id == user.id))
    query = (select(Leave, Employee).join(Employee, Employee.id == Leave.employee_id)
             .order_by(Leave.id.desc()).limit(100))
    if user.role not in ADMINS:
        visible = Employee.id == (me.id if me else 0)
        if me and user.role == Role.MANAGER:
            visible = or_(visible, Employee.manager_id == me.id)
        query = query.where(visible)
    items = [{"id": x.id, "name": e.full_name, "kind": x.kind, "start": x.start_date,
              "end": x.end_date, "days": x.days, "reason": x.reason, "status": x.status,
              "can_decide": x.status == "PENDING" and e.user_id != user.id
              and user.role != Role.EMPLOYEE,
              "can_cancel": e.user_id == user.id and x.status in ("PENDING", "APPROVED")
              and x.start_date > today()}
             for x, e in db.execute(query)]
    balances = {}
    if me:
        year = today().year
        rows = db.execute(select(Leave.kind, func.sum(Leave.days)).where(
            Leave.employee_id == me.id, Leave.status.in_(["PENDING", "APPROVED"]),
            Leave.start_date.between(date(year, 1, 1), date(year, 12, 31)))
            .group_by(Leave.kind))
        used = dict(rows.all())
        balances = {k: v - used.get(k, 0) for k, v in ALLOWANCE.items()}
    holidays = db.scalars(select(Holiday).where(Holiday.day >= today()).order_by(Holiday.day))
    return {"items": items, "balances": balances,
            "holidays": [{"day": h.day, "name": h.name} for h in holidays]}


@router.post("/{leave_id}/decide")
def decide(leave_id: int, data: Decision, db: Session = Depends(get_db),
           user: User = Depends(current_user)):
    item = db.get(Leave, leave_id, with_for_update=True)
    if not item:
        raise HTTPException(404, "Leave not found")
    employee = db.get(Employee, item.employee_id)
    me = db.scalar(select(Employee).where(Employee.user_id == user.id))
    is_manager = user.role == Role.MANAGER and me and employee.manager_id == me.id
    if employee.user_id == user.id or not (user.role in ADMINS or is_manager):
        raise HTTPException(403, "You cannot decide this leave")
    if item.status != "PENDING":
        raise HTTPException(409, "Already decided")
    item.status = "APPROVED" if data.approve else "REJECTED"
    db.add(AuditLog(user_id=user.id, action=f"{item.status}_LEAVE_{item.id}"))
    db.commit()
    return {"status": item.status}


@router.post("/{leave_id}/cancel")
def cancel(leave_id: int, db: Session = Depends(get_db),
           employee: Employee = Depends(my_employee)):
    item = db.get(Leave, leave_id, with_for_update=True)
    if (not item or item.employee_id != employee.id or item.start_date <= today()
            or item.status not in ("PENDING", "APPROVED")):
        raise HTTPException(400, "This leave cannot be cancelled")
    item.status = "CANCELLED"
    db.commit()
    return {"status": item.status}


@router.post("/holidays", status_code=201,
             dependencies=[Depends(require_roles(Role.SUPER_ADMIN, Role.HR_ADMIN))])
def add_holiday(data: HolidayIn, db: Session = Depends(get_db)):
    db.merge(Holiday(day=data.day, name=data.name))
    db.commit()
    return {"day": data.day}
