from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.permissions import current_user
from app.database.connection import get_db
from app.models import AttendanceSession, AuditLog, Employee, User

from app.services.location_check import Position, check_location

router = APIRouter(prefix="/attendance", tags=["attendance"])


class SessionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    clock_in: datetime
    clock_out: datetime | None
    status: str
    reason: str | None


def my_employee(db: Session = Depends(get_db), user: User = Depends(current_user)):
    employee = db.scalar(select(Employee).where(Employee.user_id == user.id))
    if not employee:
        raise HTTPException(404, "No employee profile")
    return employee


@router.post("/clock-in", response_model=SessionOut, status_code=201)
def clock_in(where: Position, db: Session = Depends(get_db), employee: Employee = Depends(my_employee)):
    check_location(db, employee.id, where)
    session = AttendanceSession(employee_id=employee.id)
    db.add_all([session, AuditLog(user_id=employee.user_id, action="CLOCK_IN")])
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "You are already clocked in")
    return session


@router.post("/clock-out", response_model=SessionOut)
def clock_out(db: Session = Depends(get_db), employee: Employee = Depends(my_employee)):
    session = db.scalar(
        select(AttendanceSession)
        .where(AttendanceSession.employee_id == employee.id,
               AttendanceSession.clock_out.is_(None))
        .with_for_update())
    if not session:
        raise HTTPException(409, "You are not clocked in")
    session.clock_out = datetime.now(timezone.utc)
    session.status = "CLOCKED_OUT"
    session.reason = "MANUAL"
    db.add(AuditLog(user_id=employee.user_id, action="CLOCK_OUT"))
    db.commit()
    return session


@router.get("/me", response_model=list[SessionOut])
def history(db: Session = Depends(get_db), employee: Employee = Depends(my_employee)):
    return db.scalars(
        select(AttendanceSession)
        .where(AttendanceSession.employee_id == employee.id)
        .order_by(AttendanceSession.clock_in.desc())
        .limit(30)).all()