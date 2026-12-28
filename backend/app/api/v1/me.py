from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.v1.attendance import my_employee
from app.database.connection import get_db
from app.models import ApprovedTime, AttendanceSession, Device, DeviceEvent, Employee

router = APIRouter(prefix="/me", tags=["my dashboard"])
IST = timezone(timedelta(hours=5, minutes=30))
PAIRS = {"INACTIVITY_STARTED": "ACTIVITY_RESUMED", "LAPTOP_LID_CLOSED": "LAPTOP_LID_OPENED",
         "LAPTOP_SLEEP": "LAPTOP_RESUMED"}


def merge(spans):
    result = []
    for start, end in sorted(s for s in spans if s[1] > s[0]):
        if result and start <= result[-1][1]:
            result[-1][1] = max(result[-1][1], end)
        else:
            result.append([start, end])
    return result


def away_spans(events, now):
    """events: (type, time, idle_seconds) in time order."""
    spans, open_at = [], {}
    for kind, when, idle in events:
        if kind in PAIRS:
            back = idle if kind == "INACTIVITY_STARTED" else 0
            open_at.setdefault(PAIRS[kind], when - timedelta(seconds=back))
        elif kind in open_at:
            spans.append((open_at.pop(kind), when))
    spans += [(start, now) for start in open_at.values()]
    return merge(spans)


def subtract(spans, remove):
    for r_start, r_end in remove:
        spans = [part for start, end in spans
                 for part in ((start, min(end, r_start)), (max(start, r_end), end))
                 if part[1] > part[0]]
    return spans


def overlap(spans, start, end):
    return sum(max(0, (min(b, end) - max(a, start)).total_seconds()) for a, b in spans)


@router.get("/summary")
def summary(db: Session = Depends(get_db), employee: Employee = Depends(my_employee)):
    now = datetime.now(timezone.utc)
    since = now - timedelta(days=8)
    sessions = db.scalars(select(AttendanceSession)
                          .where(AttendanceSession.employee_id == employee.id,
                                 AttendanceSession.clock_in >= since)
                          .order_by(AttendanceSession.clock_in)).all()
    events = db.execute(select(DeviceEvent.event_type, DeviceEvent.event_time, DeviceEvent.idle_seconds)
                        .join(Device, Device.id == DeviceEvent.device_id)
                        .where(Device.employee_id == employee.id, DeviceEvent.event_time >= since)
                        .order_by(DeviceEvent.event_time)).all()
    breaks = db.execute(select(ApprovedTime.start_time, ApprovedTime.end_time)
                        .where(ApprovedTime.employee_id == employee.id,
                               ApprovedTime.kind == "BREAK",
                               ApprovedTime.end_time >= since)).all()
    meetings = db.execute(select(ApprovedTime.start_time, ApprovedTime.end_time)
                          .where(ApprovedTime.employee_id == employee.id,
                                 ApprovedTime.kind == "MEETING",
                                 ApprovedTime.end_time >= since)).all()

    days = []
    today = now.astimezone(IST).date()
    for n in range(6, -1, -1):
        date = today - timedelta(days=n)
        mine = [s for s in sessions if s.clock_in.astimezone(IST).date() == date]
        worked = away = 0
        for s in mine:
            end = s.clock_out or now
            # idle time is counted per session, so an old unmatched event can't spill over
            own = [e for e in events if s.clock_in <= e[1] <= end]
            gaps = subtract(away_spans(own, end), [tuple(m) for m in meetings])
            gaps = merge([tuple(g) for g in gaps] + [tuple(b) for b in breaks])  # breaks are not work
            worked += (end - s.clock_in).total_seconds()
            away += overlap(gaps, s.clock_in, end)
        last = max((s.clock_out or now for s in mine), default=None)
        still_in = any(s.clock_out is None for s in mine)
        days.append({
            "day": date.strftime("%a %d %b"),
            "first_in": mine[0].clock_in if mine else None,
            "last_out": None if still_in else last,
            "gross_minutes": int((last - mine[0].clock_in).total_seconds() // 60) if mine else 0,
            "effective_minutes": int((worked - away) // 60),
        })
    return {"clocked_in": any(s.clock_out is None for s in sessions), "days": days}
