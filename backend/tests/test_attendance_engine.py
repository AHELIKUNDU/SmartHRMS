from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select

from app.database.connection import SessionLocal
from app.models import ApprovedTime, AttendanceSession, Employee, Notification
from app.services.attendance_engine import apply_event, sweep


def now():
    return datetime.now(timezone.utc)


def open_session(db, employee_id):
    session = AttendanceSession(employee_id=employee_id, clock_in=now() - timedelta(hours=1))
    db.add(session)
    db.flush()
    return session


def event(db, session, kind, minutes_ago=0):
    employee = db.get(Employee, session.employee_id)
    apply_event(db, session, employee, kind, now() - timedelta(minutes=minutes_ago))
    db.commit()


def emails(db, session):
    return db.scalar(select(func.count()).where(Notification.session_id == session.id))


def test_idle_past_grace_clocks_out_once(make_employee):
    employee_id, _ = make_employee()
    with SessionLocal() as db:
        session = open_session(db, employee_id)
        event(db, session, "INACTIVITY_STARTED", minutes_ago=5)
        sweep(db)
        sweep(db)
        assert session.status == "CLOCKED_OUT"
        assert emails(db, session) == 1


def test_approved_meeting_prevents_clock_out(make_employee):
    employee_id, _ = make_employee()
    with SessionLocal() as db:
        session = open_session(db, employee_id)
        db.add(ApprovedTime(employee_id=employee_id, kind="MEETING",
                            start_time=now() - timedelta(minutes=10),
                            end_time=now() + timedelta(minutes=30)))
        event(db, session, "INACTIVITY_STARTED", minutes_ago=5)
        sweep(db)
        assert session.status == "EXEMPT"
        assert emails(db, session) == 0


def test_return_and_lid_reopen_cancel_clock_out(make_employee):
    employee_id, _ = make_employee()
    with SessionLocal() as db:
        session = open_session(db, employee_id)
        event(db, session, "INACTIVITY_STARTED")
        event(db, session, "ACTIVITY_RESUMED")
        assert session.status == "ACTIVE"
        event(db, session, "LAPTOP_LID_CLOSED")
        event(db, session, "LAPTOP_LID_OPENED")
        assert session.status == "ACTIVE" and session.deadline is None
