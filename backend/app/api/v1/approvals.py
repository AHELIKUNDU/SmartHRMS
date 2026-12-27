from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.permissions import require_roles
from app.database.connection import get_db
from app.models import ApprovedTime, Employee, Role, User

router = APIRouter(prefix="/approvals", tags=["approvals"])


class ApprovalIn(BaseModel):
    employee_id: int
    kind: Literal["BREAK", "MEETING"]
    minutes: int = Field(gt=0, le=480)


@router.post("", status_code=201)
def approve(data: ApprovalIn, db: Session = Depends(get_db), user: User = Depends(
        require_roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.MANAGER))):
    employee = db.get(Employee, data.employee_id)
    if not employee:
        raise HTTPException(404, "Employee not found")
    if user.role == Role.MANAGER:
        me = db.scalar(select(Employee).where(Employee.user_id == user.id))
        if not me or employee.manager_id != me.id:
            raise HTTPException(403, "Not in your team")
    start = datetime.now(timezone.utc)
    end = start + timedelta(minutes=data.minutes)
    db.add(ApprovedTime(employee_id=employee.id, kind=data.kind, start_time=start, end_time=end))
    db.commit()
    return {"approved_until": end}
