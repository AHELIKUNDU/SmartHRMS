from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import AwareDatetime, BaseModel, Field
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.api.v1.attendance import my_employee
from app.core.permissions import current_user
from app.database.connection import get_db
from app.models import (ApprovedTime, AttendanceSession, AuditLog, Employee, Role, User,
                        WorkRequest)

router = APIRouter(prefix="/requests", tags=["requests"])
ADMINS = (Role.SUPER_ADMIN, Role.HR_ADMIN)


class RequestIn(BaseModel):
    kind: Literal["BREAK", "MEETING", "CORRECTION"]
    note: str = Field(min_length=3, max_length=300)
    start_time: AwareDatetime | None = None
    minutes: int | None = Field(default=None, gt=0, le=480)
    session_id: int | None = None
    clock_out: AwareDatetime | None = None


class Decision(BaseModel):
    approve: bool


def check_correction(db, employee_id, session_id, clock_out):
    session = db.get(AttendanceSession, session_id)
    if not session or session.employee_id != employee_id or not session.clock_out:
        raise HTTPException(400, "Choose one of your finished sessions")
    if not session.clock_in < clock_out <= datetime.now(timezone.utc):
        raise HTTPException(400, "Clock-out must be after clock-in and not in the future")
    overlap = db.scalar(select(AttendanceSession.id).where(
        AttendanceSession.employee_id == employee_id, AttendanceSession.id != session.id,
        AttendanceSession.clock_in > session.clock_in,
        AttendanceSession.clock_in < clock_out).limit(1))
    if overlap:
        raise HTTPException(400, "That time overlaps your next session")
    return session


@router.post("", status_code=201)
def create(data: RequestIn, db: Session = Depends(get_db),
           employee: Employee = Depends(my_employee)):
    if data.kind == "CORRECTION":
        if not data.session_id or not data.clock_out:
            raise HTTPException(400, "Choose a session and the correct clock-out time")
        check_correction(db, employee.id, data.session_id, data.clock_out)
        item = WorkRequest(session_id=data.session_id, end_time=data.clock_out)
    else:
        if not data.start_time or not data.minutes:
            raise HTTPException(400, "Give a start time and duration")
        end = data.start_time + timedelta(minutes=data.minutes)
        if end <= datetime.now(timezone.utc):
            raise HTTPException(400, "That time has already passed")
        item = WorkRequest(start_time=data.start_time, end_time=end)
    item.employee_id, item.kind, item.note = employee.id, data.kind, data.note
    db.add(item)
    db.commit()
    return {"id": item.id}


@router.get("")
def list_requests(db: Session = Depends(get_db), user: User = Depends(current_user)):
    me = db.scalar(select(Employee).where(Employee.user_id == user.id))
    query = (select(WorkRequest, Employee).join(Employee, Employee.id == WorkRequest.employee_id)
             .order_by(WorkRequest.id.desc()).limit(50))
    if user.role not in ADMINS:
        if not me:
            return []
        visible = Employee.id == me.id
        if user.role == Role.MANAGER:
            visible = or_(visible, Employee.manager_id == me.id)
        query = query.where(visible)
    return [{"id": r.id, "name": e.full_name, "kind": r.kind, "note": r.note,
             "start_time": r.start_time, "end_time": r.end_time, "status": r.status,
             "can_decide": r.status == "PENDING" and e.user_id != user.id}
            for r, e in db.execute(query)]


@router.post("/{request_id}/decide")
def decide(request_id: int, data: Decision, db: Session = Depends(get_db),
           user: User = Depends(current_user)):
    item = db.get(WorkRequest, request_id, with_for_update=True)
    if not item:
        raise HTTPException(404, "Request not found")
    employee = db.get(Employee, item.employee_id)
    me = db.scalar(select(Employee).where(Employee.user_id == user.id))
    is_manager = user.role == Role.MANAGER and me and employee.manager_id == me.id
    if employee.user_id == user.id or not (user.role in ADMINS or is_manager):
        raise HTTPException(403, "You cannot decide this request")
    if item.status != "PENDING":
        raise HTTPException(409, "Already decided")
    if data.approve and item.kind == "CORRECTION":
        session = check_correction(db, employee.id, item.session_id, item.end_time)
        session.clock_out, session.reason = item.end_time, "CORRECTED"
    elif data.approve:
        db.add(ApprovedTime(employee_id=employee.id, kind=item.kind,
                            start_time=item.start_time, end_time=item.end_time))
    item.status = "APPROVED" if data.approve else "REJECTED"
    item.decided_by = user.id
    db.add(AuditLog(user_id=user.id, action=f"{item.status}_{item.kind}_{item.id}"))
    db.commit()
    return {"status": item.status}
