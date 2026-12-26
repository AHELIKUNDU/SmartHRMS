import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import AwareDatetime, BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.v1.attendance import my_employee
from app.core.permissions import require_roles
from app.database.connection import get_db
from app.models import AttendanceSession, AuditLog, Device, DeviceEvent, Employee, Role

router = APIRouter(prefix="/devices", tags=["devices"])


def digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


class DeviceRegister(BaseModel):
    device_uid: UUID
    name: str = Field(min_length=1, max_length=100)


@router.post("/register", status_code=201)
def register(data: DeviceRegister, db: Session = Depends(get_db),
             employee: Employee = Depends(my_employee)):
    uid = str(data.device_uid)
    device = db.scalar(select(Device).where(Device.device_uid == uid))
    if device and device.employee_id != employee.id:
        raise HTTPException(409, "Device belongs to another employee")
    if not device:
        device = Device(device_uid=uid, employee_id=employee.id)
        db.add(device)
    token = secrets.token_urlsafe(32)
    device.name = data.name
    device.token_hash = digest(token)
    db.commit()
    return {"device_token": token}


@router.post("/heartbeat")
def heartbeat(x_device_token: str = Header(), db: Session = Depends(get_db)):
    device = db.scalar(select(Device).where(Device.token_hash == digest(x_device_token)))
    if not device or not db.get(Employee, device.employee_id).is_active:
        raise HTTPException(401, "Unknown or disabled device")
    device.last_seen = datetime.now(timezone.utc)
    db.commit()
    return {"status": "ok"}


@router.get("", dependencies=[Depends(require_roles(Role.SUPER_ADMIN, Role.HR_ADMIN))])
def list_devices(db: Session = Depends(get_db)):
    limit = datetime.now(timezone.utc) - timedelta(seconds=90)
    return [{"name": d.name, "employee_id": d.employee_id, "last_seen": d.last_seen,
             "online": bool(d.last_seen and d.last_seen > limit)}
            for d in db.scalars(select(Device))]


class EventIn(BaseModel):
    event_uid: UUID
    event_type: Literal["INACTIVITY_STARTED", "ACTIVITY_RESUMED", "LAPTOP_LID_CLOSED",
                        "LAPTOP_SLEEP", "LAPTOP_RESUMED", "SYSTEM_SHUTDOWN"]
    event_time: AwareDatetime
    idle_seconds: int = Field(ge=0)


@router.post("/events")
def receive_event(data: EventIn, x_device_token: str = Header(),
                  db: Session = Depends(get_db)):
    device = db.scalar(select(Device).where(Device.token_hash == digest(x_device_token)))
    employee = db.get(Employee, device.employee_id) if device else None
    if not employee or not employee.is_active:
        raise HTTPException(401, "Unknown or disabled device")
    if data.event_time > datetime.now(timezone.utc) + timedelta(minutes=5):
        raise HTTPException(400, "Event time is in the future")
    if db.scalar(select(DeviceEvent).where(DeviceEvent.event_uid == str(data.event_uid))):
        return {"result": "duplicate"}

    db.add(DeviceEvent(device_id=device.id, event_uid=str(data.event_uid),
                       event_type=data.event_type, event_time=data.event_time,
                       idle_seconds=data.idle_seconds))
    session = db.scalar(
        select(AttendanceSession)
        .where(AttendanceSession.employee_id == employee.id,
               AttendanceSession.clock_out.is_(None))
        .with_for_update())
    changes = {"INACTIVITY_STARTED": ("ACTIVE", "INACTIVE_PENDING"),
               "ACTIVITY_RESUMED": ("INACTIVE_PENDING", "ACTIVE")}
    if session and data.event_type in changes and data.event_time >= session.clock_in:
        old, new = changes[data.event_type]
        if session.status == old:
            session.status = new
            db.add(AuditLog(user_id=employee.user_id, action=new))
    db.commit()
    return {"result": "recorded"}
