from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.permissions import require_roles
from app.database.connection import get_db
from app.models import AttendanceSession, Employee, JobRole, Role, User

router = APIRouter(prefix="/workforce", tags=["workforce"])
IST = timezone(timedelta(hours=5, minutes=30))
admins = require_roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
viewers = require_roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.MANAGER)


class TitleIn(BaseModel):
    title: str = Field(min_length=2, max_length=80)


def people(db: Session, user: User):
    query = (select(Employee.id, User.email, JobRole.title)
             .join(User, User.id == Employee.user_id)
             .outerjoin(JobRole, JobRole.employee_id == Employee.id)
             .where(User.is_active).order_by(User.email))
    if user.role == Role.MANAGER:
        me = db.scalar(select(Employee.id).where(Employee.user_id == user.id))
        query = query.where(Employee.manager_id == (me or -1))
    return db.execute(query).all()


@router.get("/job-roles")
def job_roles(db: Session = Depends(get_db), user: User = Depends(admins)):
    return [{"employee_id": i, "email": e, "title": t} for i, e, t in people(db, user)]


@router.put("/job-roles/{employee_id}")
def set_job_role(employee_id: int, data: TitleIn, db: Session = Depends(get_db),
                 user: User = Depends(admins)):
    title = " ".join(data.title.split())
    if len(title) < 2:
        raise HTTPException(422, "Enter a role name")
    if not db.get(Employee, employee_id):
        raise HTTPException(404, "Employee not found")
    row = db.scalar(select(JobRole).where(JobRole.employee_id == employee_id))
    if not row:
        row = JobRole(employee_id=employee_id)
        db.add(row)
    row.title = title
    db.commit()
    return {"status": "ok"}


@router.get("/insights")
def insights(db: Session = Depends(get_db), user: User = Depends(viewers)):
    team = people(db, user)
    emails = {i: e for i, e, _ in team}
    now = datetime.now(timezone.utc)
    today = now.astimezone(IST).date()
    days = [today - timedelta(days=n) for n in range(13, -1, -1)]
    sessions = db.scalars(select(AttendanceSession).where(
        AttendanceSession.employee_id.in_(list(emails)),
        AttendanceSession.clock_in >= now - timedelta(days=15))).all()

    hours, present = defaultdict(float), defaultdict(set)
    per_person, first_in, reasons = defaultdict(float), {}, Counter()
    for s in sorted(sessions, key=lambda s: s.clock_in):
        start = s.clock_in.astimezone(IST)
        day = start.date()
        if day < days[0]:
            continue
        worked = ((s.clock_out or now) - s.clock_in).total_seconds() / 3600
        hours[day] += worked
        present[day].add(s.employee_id)
        per_person[s.employee_id] += worked
        first_in.setdefault((s.employee_id, day), start.hour)
        if s.clock_out:
            reasons[(s.reason or "OTHER").replace("_", " ").title()] += 1

    arrivals = Counter(first_in.values())
    titles = Counter(t or "Not set" for _, _, t in team)
    top = sorted(per_person.items(), key=lambda x: -x[1])[:8]
    return {
        "employees": len(team),
        "present_today": len(present[today]),
        "total_hours": round(sum(hours.values()), 1),
        "daily": [{"day": d.strftime("%d %b"), "hours": round(hours[d], 1),
                   "present": len(present[d])} for d in days],
        "reasons": [{"name": k, "value": v} for k, v in reasons.most_common()],
        "roles": [{"name": k, "value": v} for k, v in titles.most_common(10)],
        "arrivals": [{"name": f"{h:02d}:00", "value": arrivals[h]} for h in sorted(arrivals)],
        "top": [{"name": emails[i].split("@")[0], "value": round(h, 1)} for i, h in top],
    }
