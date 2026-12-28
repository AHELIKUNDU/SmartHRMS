from collections import Counter, defaultdict
from datetime import datetime, time, timedelta, timezone

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.permissions import require_roles
from app.database.connection import get_db
from app.models import AttendanceSession, Employee, Notification, Role, User

router = APIRouter(prefix="/analytics", tags=["analytics"])
IST = timezone(timedelta(hours=5, minutes=30))
LATE_AFTER = time(10, 0)


@router.get("")
def analytics(days: int = Query(30, ge=7, le=90), db: Session = Depends(get_db),
              user: User = Depends(require_roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.MANAGER))):
    query = select(Employee).options(joinedload(Employee.department))
    if user.role == Role.MANAGER:
        me = db.scalar(select(Employee).where(Employee.user_id == user.id))
        query = query.where(Employee.manager_id == (me.id if me else 0))
    people = {e.id: e for e in db.scalars(query)}

    now = datetime.now(timezone.utc)
    first_day = now.astimezone(IST).date() - timedelta(days=days - 1)
    since = datetime.combine(first_day, time(), IST)
    rows = db.execute(
        select(AttendanceSession, Notification.id)
        .outerjoin(Notification, Notification.session_id == AttendanceSession.id)
        .where(AttendanceSession.employee_id.in_(people),
               AttendanceSession.clock_in >= since)
        .order_by(AttendanceSession.clock_in)).all()

    worked = defaultdict(float)  # (day, employee) -> hours, counted on the clock-in day
    first_in, reasons, auto, corrected = {}, Counter(), 0, 0
    for session, note_id in rows:
        start = session.clock_in.astimezone(IST)
        key = (start.date(), session.employee_id)
        worked[key] += ((session.clock_out or now) - session.clock_in).total_seconds() / 3600
        first_in.setdefault(key, start.time())
        if note_id:  # a notification exists only for automatic clock-outs
            auto += 1
            if session.reason == "CORRECTED":
                corrected += 1
            else:
                reasons[session.reason] += 1

    daily = []
    for n in range(days):
        day = first_day + timedelta(days=n)
        hours = [h for (d, _), h in worked.items() if d == day]
        daily.append({"label": day.strftime("%d %b"), "hours": round(sum(hours), 1),
                      "present": len(hours)})

    departments = defaultdict(list)
    late = Counter()
    for (day, employee_id), hours in worked.items():
        departments[people[employee_id].department_name].append(hours)
        if first_in[(day, employee_id)] > LATE_AFTER:
            late[people[employee_id].full_name] += 1

    return {
        "daily": daily,
        "departments": [{"label": k, "value": round(sum(v) / len(v), 1)}
                        for k, v in departments.items()],
        "late": [{"label": k, "value": v} for k, v in late.most_common(5)],
        "reasons": [{"label": k, "value": v} for k, v in reasons.most_common()],
        "auto_total": auto, "corrected": corrected,
    }
