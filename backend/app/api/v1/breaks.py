from datetime import datetime, time, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.v1.attendance import my_employee
from app.database.connection import get_db
from app.models import ApprovedTime, AttendanceSession, AuditLog, Employee
from app.models.employee_record import shift_for

router = APIRouter(prefix="/breaks", tags=["breaks"])
IST = timezone(timedelta(hours=5, minutes=30))
LATE_GRACE_MINUTES = 15
BREAK_MINUTES = 60  # total for one day


def today_data(db: Session, employee: Employee):
    now = datetime.now(timezone.utc)
    today = now.astimezone(IST).date()
    _, shift_start, shift_end = shift_for(db, employee.id)
    start = datetime.combine(today, shift_start, IST)
    end = datetime.combine(today, shift_end, IST)
    midnight = datetime.combine(today, time.min, IST)
    sessions = db.scalars(select(AttendanceSession).where(
        AttendanceSession.employee_id == employee.id,
        AttendanceSession.clock_in >= midnight.astimezone(timezone.utc))
        .order_by(AttendanceSession.clock_in)).all()
    breaks = db.scalars(select(ApprovedTime).where(
        ApprovedTime.employee_id == employee.id, ApprovedTime.kind == "BREAK",
        ApprovedTime.end_time > midnight.astimezone(timezone.utc))).all()
    # break time only counts while clocked in
    used = sum(max(0, (min(b.end_time, s.clock_out or now, now)
                       - max(b.start_time, s.clock_in)).total_seconds())
               for b in breaks for s in sessions)
    running = next((s for s in sessions if s.clock_out is None), None)
    active = next((b for b in breaks if running and b.start_time <= now < b.end_time), None)
    return now, start, end, sessions, used, running, active


def status(db: Session, employee: Employee):
    now, start, end, sessions, used, running, active = today_data(db, employee)
    first = sessions[0].clock_in if sessions else None
    last = None if running or not sessions else max(s.clock_out for s in sessions)
    late = int((first - start).total_seconds() // 60) if first else 0
    finished = last or (now if running else None)
    return {
        "shift": f"{start:%I:%M %p} - {end:%I:%M %p}",
        "clocked_in": running is not None,
        "on_break": active is not None,
        "break_ends": active.end_time if active else None,
        "allowed_minutes": BREAK_MINUTES,
        "used_seconds": int(used),
        "late_minutes": late if late > LATE_GRACE_MINUTES else 0,
        "early_minutes": max(0, int((end - last).total_seconds() // 60)) if last else 0,
        "overtime_minutes": max(0, int((finished - max(end, first)).total_seconds() // 60)) if finished else 0,
    }


@router.get("/today")
def today(db: Session = Depends(get_db), employee: Employee = Depends(my_employee)):
    return status(db, employee)


def lock_session(db, employee):
    return db.scalar(select(AttendanceSession).where(
        AttendanceSession.employee_id == employee.id,
        AttendanceSession.clock_out.is_(None)).with_for_update())


@router.post("/start")
def start_break(db: Session = Depends(get_db), employee: Employee = Depends(my_employee)):
    if not lock_session(db, employee):
        raise HTTPException(409, "Clock in before starting a break")
    now, *_, used, _, active = today_data(db, employee)
    left = BREAK_MINUTES * 60 - used
    if active:
        raise HTTPException(409, "You are already on a break")
    if left < 1:
        raise HTTPException(409, "You have used your break time for today")
    db.add(ApprovedTime(employee_id=employee.id, kind="BREAK",
                        start_time=now, end_time=now + timedelta(seconds=left)))
    db.add(AuditLog(user_id=employee.user_id, action="BREAK_STARTED"))
    db.commit()
    return status(db, employee)


@router.post("/stop")
def stop_break(db: Session = Depends(get_db), employee: Employee = Depends(my_employee)):
    session = lock_session(db, employee)
    *_, active = today_data(db, employee)
    if not active:
        raise HTTPException(409, "You are not on a break")
    active.end_time = datetime.now(timezone.utc)
    session.status = "ACTIVE"
    session.deadline = session.pending_reason = None
    db.add(AuditLog(user_id=employee.user_id, action="BREAK_ENDED"))
    db.commit()
    return status(db, employee)
