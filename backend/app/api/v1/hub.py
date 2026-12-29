from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.v1.orbit import allowance, approved_leave, context, display_name
from app.core.permissions import current_user, require_roles
from app.database.connection import get_db
from app.models import Announcement, AttendanceSession, Employee, Role, User, WorkMode

router = APIRouter(prefix="/hub", tags=["employee hub"])
admins = require_roles(Role.SUPER_ADMIN, Role.HR_ADMIN)


class Post(BaseModel):
    title: str = Field(min_length=3, max_length=120)
    body: str = Field(min_length=3, max_length=1000)


class Mode(BaseModel):
    mode: Literal["Office", "Remote"]


def open_session(db, employee):
    return employee and db.scalar(select(AttendanceSession).where(
        AttendanceSession.employee_id == employee.id, AttendanceSession.clock_out.is_(None)))


@router.get("")
def hub(db: Session = Depends(get_db), user: User = Depends(current_user)):
    meta, today, _ = context(db)
    me = db.scalar(select(Employee).where(Employee.user_id == user.id))
    away = []
    if me:
        # teammates share my manager; managers also see their reports
        for person, account in db.execute(select(Employee, User).join(User, User.id == Employee.user_id)
                                          .where(User.is_active)).all():
            team = person.manager_id == me.id or (me.manager_id and person.manager_id == me.manager_id)
            if team and person.id != me.id and any(
                    start <= today <= end
                    for _, start, end in approved_leave(db, meta, person.id, allowance())):
                away.append(display_name(person, account))
    session = open_session(db, me)
    mode = session and db.scalar(select(WorkMode.mode).where(WorkMode.session_id == session.id))
    posts = db.scalars(select(Announcement).order_by(Announcement.id.desc()).limit(10)).all()
    return {"on_leave": away, "mode": mode or "Office",
            "announcements": [{"id": p.id, "title": p.title, "body": p.body, "at": p.created_at} for p in posts]}


@router.post("/mode")
def set_mode(data: Mode, db: Session = Depends(get_db), user: User = Depends(current_user)):
    me = db.scalar(select(Employee).where(Employee.user_id == user.id))
    session = open_session(db, me)
    if not session:
        raise HTTPException(409, "Clock in first")
    row = db.scalar(select(WorkMode).where(WorkMode.session_id == session.id))
    if not row:
        row = WorkMode(session_id=session.id)
        db.add(row)
    row.mode = data.mode
    db.commit()
    return {"mode": row.mode}


@router.post("/announcements", status_code=201)
def publish(data: Post, db: Session = Depends(get_db), user: User = Depends(admins)):
    db.add(Announcement(title=data.title.strip(), body=data.body.strip(), posted_by=user.id))
    db.commit()
    return {"status": "ok"}


@router.delete("/announcements/{post_id}", dependencies=[Depends(admins)])
def remove(post_id: int, db: Session = Depends(get_db)):
    post = db.get(Announcement, post_id)
    if not post:
        raise HTTPException(404, "Announcement not found")
    db.delete(post)
    db.commit()
    return {"status": "ok"}
