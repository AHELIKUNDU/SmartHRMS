from datetime import datetime, timedelta, timezone

from sqlalchemy import select

from app.core.config import settings
from app.models import ApprovedTime, AttendanceSession, AuditLog, Employee, Notification


def close(db, session, user_id, reason, when):
    session.clock_out = max(when, session.clock_in)
    session.status = "CLOCKED_OUT"
    session.reason = reason
    session.deadline = session.pending_reason = None
    db.add(AuditLog(user_id=user_id, action=f"AUTO_OUT_{reason}"[:50]))
    db.add(Notification(session_id=session.id))  # saved together with the clock-out


def apply_event(db, session, employee, kind, when):
    if kind == "SYSTEM_SHUTDOWN":
        close(db, session, employee.user_id, kind, when)
        return
    deadline = when + timedelta(seconds=settings.grace_seconds)
    if kind == "INACTIVITY_STARTED" and session.status == "ACTIVE":
        session.status, session.pending_reason = "INACTIVE_PENDING", "INACTIVITY"
        session.deadline = deadline
    elif kind == "LAPTOP_LID_CLOSED" and session.pending_reason != kind:
        session.status, session.pending_reason = "INACTIVE_PENDING", kind
        session.deadline = deadline
    elif ((kind == "ACTIVITY_RESUMED" and session.pending_reason == "INACTIVITY")
          or (kind == "LAPTOP_LID_OPENED" and session.pending_reason == "LAPTOP_LID_CLOSED")):
        session.status = "ACTIVE"
        session.deadline = session.pending_reason = None
    else:
        return
    db.add(AuditLog(user_id=employee.user_id, action=session.status))


def sweep(db):
    now = datetime.now(timezone.utc)
    rows = db.execute(
        select(AttendanceSession, Employee)
        .join(Employee, Employee.id == AttendanceSession.employee_id)
        .where(AttendanceSession.clock_out.is_(None), AttendanceSession.deadline <= now)
        .with_for_update(of=AttendanceSession, skip_locked=True)).all()
    for session, employee in rows:
        approval = db.scalar(
            select(ApprovedTime)
            .where(ApprovedTime.employee_id == employee.id,
                   ApprovedTime.start_time <= now, ApprovedTime.end_time > now)
            .order_by(ApprovedTime.end_time.desc()).limit(1))
        if approval and (session.pending_reason == "INACTIVITY" or approval.kind == "BREAK"):
            session.status = "EXEMPT"
            session.deadline = approval.end_time + timedelta(seconds=settings.grace_seconds)
        else:
            close(db, session, employee.user_id, session.pending_reason, session.deadline)
    db.commit()
