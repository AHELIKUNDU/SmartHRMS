from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.permissions import current_user
from app.database.connection import get_db
from app.models import AttendanceSession, Device, Employee, Notification, Role, User

router = APIRouter(prefix="/dashboard", tags=["dashboard"])
IST = timezone(timedelta(hours=5, minutes=30))


@router.get("")
def dashboard(db: Session = Depends(get_db), user: User = Depends(current_user)):
    now = datetime.now(timezone.utc)
    day_start = now.astimezone(IST).replace(hour=0, minute=0, second=0, microsecond=0)
    me = db.scalar(select(Employee).where(Employee.user_id == user.id))

    if user.role in (Role.SUPER_ADMIN, Role.HR_ADMIN):
        team = db.scalars(select(Employee).order_by(Employee.id)).all()
    elif user.role == Role.MANAGER and me:
        team = db.scalars(select(Employee).where(Employee.manager_id == me.id)).all()
    else:
        team = []
    team = [e for e in team if e.is_active]

    def summary(employee):
        sessions = db.scalars(
            select(AttendanceSession)
            .where(AttendanceSession.employee_id == employee.id,
                   or_(AttendanceSession.clock_out.is_(None),
                       AttendanceSession.clock_out > day_start))).all()
        seconds = sum(((s.clock_out or now) - max(s.clock_in, day_start)).total_seconds()
                      for s in sessions)
        current = next((s for s in sessions if not s.clock_out), None)
        last_auto = db.scalar(
            select(AttendanceSession)
            .where(AttendanceSession.employee_id == employee.id,
                   AttendanceSession.clock_out.is_not(None),
                   AttendanceSession.reason.not_in(["MANUAL", "CORRECTED"]))
            .order_by(AttendanceSession.clock_out.desc()).limit(1))
        online = db.scalar(select(Device.id).where(
            Device.employee_id == employee.id,
            Device.last_seen > now - timedelta(seconds=90)).limit(1))
        return {"id": employee.id, "code": employee.employee_code, "name": employee.full_name,
                "status": current.status if current else "CLOCKED_OUT",
                "today_minutes": int(seconds // 60), "online": bool(online),
                "last_auto_reason": last_auto.reason if last_auto else None}

    alerts = []
    if team:
        rows = db.execute(
            select(Notification, AttendanceSession, Employee)
            .join(AttendanceSession, AttendanceSession.id == Notification.session_id)
            .join(Employee, Employee.id == AttendanceSession.employee_id)
            .where(Employee.id.in_([e.id for e in team]))
            .order_by(Notification.id.desc()).limit(10)).all()
        alerts = [{"id": n.id, "name": e.full_name, "reason": s.reason,
                   "time": s.clock_out, "email": n.status} for n, s, e in rows]

    return {"me": summary(me) if me else None,
            "team": [summary(e) for e in team], "alerts": alerts}
