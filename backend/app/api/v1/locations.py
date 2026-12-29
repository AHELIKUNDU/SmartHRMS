from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.permissions import current_user
from app.database.connection import get_db
from app.models import Employee, Role, User, WorkLocation
from app.services.calendar_rules import day_type
from app.services.location_check import today

router = APIRouter(prefix="/locations", tags=["locations"])
ADMINS = (Role.SUPER_ADMIN, Role.HR_ADMIN)


class LocationIn(BaseModel):
    employee_id: int | None = None  # admins set an office; others request WFH
    name: str = Field(min_length=3, max_length=100)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    start_date: date | None = None
    end_date: date | None = None


class Decision(BaseModel):
    approve: bool


def profile(db, user):
    return db.scalar(select(Employee).where(Employee.user_id == user.id))


@router.post("", status_code=201)
def create(data: LocationIn, db: Session = Depends(get_db), user: User = Depends(current_user)):
    values = data.model_dump(exclude={"employee_id", "start_date", "end_date"})
    if user.role in ADMINS:
        owner = db.scalar(select(Employee.id).limit(1))
        if not owner:
            raise HTTPException(400, "Add an employee first")
        item = WorkLocation(employee_id=owner, kind="OFFICE", radius_m=200,
                            status="APPROVED", **values)
    else:
        me = profile(db, user)
        if not me or not data.start_date or not data.end_date:
            raise HTTPException(400, "Give the start and end dates")
        if not today() <= data.start_date <= data.end_date:
            raise HTTPException(400, "Check the dates")
        if db.scalar(select(WorkLocation.id).where(
                WorkLocation.employee_id == me.id, WorkLocation.kind == "WFH",
                WorkLocation.status != "REJECTED", WorkLocation.start_date <= data.end_date,
                WorkLocation.end_date >= data.start_date).limit(1)):
            raise HTTPException(409, "Only one location is allowed for those dates")
        item = WorkLocation(employee_id=me.id, kind="WFH", radius_m=200, status="PENDING",
                            start_date=data.start_date, end_date=data.end_date, **values)
    db.add(item)
    db.commit()
    return {"id": item.id}


@router.get("")
def listing(db: Session = Depends(get_db), user: User = Depends(current_user)):
    me = profile(db, user)
    query = (select(WorkLocation, Employee).join(Employee, Employee.id == WorkLocation.employee_id)
             .order_by(WorkLocation.id.desc()).limit(100))
    if user.role not in ADMINS:
        visible = Employee.id == (me.id if me else 0)
        if me and user.role == Role.MANAGER:
            visible = or_(visible, Employee.manager_id == me.id)
        query = query.where(visible)
    items = [{"id": w.id, "who": e.full_name, "kind": w.kind, "name": w.name,
              "start": w.start_date, "end": w.end_date, "status": w.status,
              "can_decide": w.status == "PENDING" and e.user_id != user.id
              and user.role != Role.EMPLOYEE} for w, e in db.execute(query)]
    people = ([{"id": e.id, "name": e.full_name} for e in db.scalars(select(Employee))]
              if user.role in ADMINS else [])
    office = db.scalar(select(WorkLocation.name).where(WorkLocation.kind == "OFFICE")
                       .order_by(WorkLocation.id.desc()).limit(1))
    return {"items": items, "people": people, "today": day_type(today()), "office": office}


@router.post("/{item_id}/decide")
def decide(item_id: int, data: Decision, db: Session = Depends(get_db),
           user: User = Depends(current_user)):
    item = db.get(WorkLocation, item_id, with_for_update=True)
    if not item or item.status != "PENDING":
        raise HTTPException(409, "No pending request")
    employee = db.get(Employee, item.employee_id)
    me = profile(db, user)
    is_manager = user.role == Role.MANAGER and me and employee.manager_id == me.id
    if employee.user_id == user.id or not (user.role in ADMINS or is_manager):
        raise HTTPException(403, "You cannot decide this request")
    item.status = "APPROVED" if data.approve else "REJECTED"
    db.commit()
    return {"status": item.status}
