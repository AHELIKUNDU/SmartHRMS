from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import MetaData, select
from sqlalchemy.orm import Session

from app.api.v1.orbit import display_name
from app.core.permissions import require_roles
from app.database.connection import get_db
from app.models import AuditLog, Employee, EmployeeRecord, Role, User
from app.services.policy import SHIFTS

router = APIRouter(prefix="/directory", tags=["directory"])
admins = require_roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
CHECKLISTS = {
    "ONBOARDING": ["Account created", "Documents collected", "Laptop registered", "Manager assigned"],
    "NOTICE": ["Handover done", "Laptop returned", "Final settlement"],
}


class Change(BaseModel):
    manager_id: int | None
    shift: str
    status: Literal["ONBOARDING", "ACTIVE", "NOTICE", "EXITED"]
    checklist: list[str]


def extras(db, table_name, key, column) -> dict:
    """Read an optional table (job roles, profiles) if it has been installed."""
    meta = MetaData()
    meta.reflect(bind=db.connection())
    table = meta.tables.get(table_name)
    if table is None:
        return {}
    return dict(db.execute(select(table.c[key], table.c[column])).all())


@router.get("")
def directory(db: Session = Depends(get_db), user: User = Depends(admins)):
    titles = extras(db, "job_roles", "employee_id", "title")
    phones = extras(db, "profiles", "user_id", "phone")
    records = {r.employee_id: r for r in db.scalars(select(EmployeeRecord))}
    rows = db.execute(select(Employee, User).join(User, User.id == Employee.user_id)).all()
    people = []
    for employee, account in rows:
        record = records.get(employee.id)
        people.append({
            "id": employee.id, "name": display_name(employee, account), "email": account.email,
            "role": account.role, "title": titles.get(employee.id, ""),
            "phone": phones.get(account.id, ""), "manager_id": employee.manager_id,
            "shift": record.shift if record else "General",
            "status": record.status if record else ("ACTIVE" if account.is_active else "EXITED"),
            "checklist": record.checklist.split("|") if record and record.checklist else [],
        })
    return {
        "people": sorted(people, key=lambda p: p["name"].lower()),
        "managers": [{"id": p["id"], "name": p["name"]} for p in people
                     if p["role"] == Role.MANAGER and p["status"] != "EXITED"],
        "shifts": [{"name": n, "hours": f"{s:%H:%M} - {e:%H:%M}"} for n, (s, e) in SHIFTS.items()],
        "checklists": CHECKLISTS,
    }


@router.put("/{employee_id}")
def update(employee_id: int, data: Change, db: Session = Depends(get_db),
           user: User = Depends(admins)):
    employee = db.get(Employee, employee_id)
    if not employee:
        raise HTTPException(404, "Employee not found")
    account = db.get(User, employee.user_id)
    exiting = data.status == "EXITED"
    if exiting and (account.id == user.id or account.role == Role.SUPER_ADMIN):
        raise HTTPException(400, "This account cannot be offboarded here")
    if data.shift not in SHIFTS:
        raise HTTPException(422, "Unknown shift")
    if data.manager_id is not None:
        manager = db.get(Employee, data.manager_id)
        if not manager or manager.id == employee.id:
            raise HTTPException(422, "Choose a different manager")
    record = db.scalar(select(EmployeeRecord).where(EmployeeRecord.employee_id == employee_id))
    if not record:
        record = EmployeeRecord(employee_id=employee_id)
        db.add(record)
    allowed = {item for items in CHECKLISTS.values() for item in items}
    record.shift, record.status = data.shift, data.status
    record.checklist = "|".join(i for i in data.checklist if i in allowed)
    employee.manager_id = data.manager_id
    # offboarding removes access; moving back restores it
    employee.is_active = account.is_active = not exiting
    db.add(AuditLog(user_id=user.id, action=f"EMPLOYEE_{data.status}"))
    db.commit()
    return {"status": "ok"}
