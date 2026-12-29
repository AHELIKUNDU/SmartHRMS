from sqlalchemy import ForeignKey, String, select
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base
from app.services.policy import SHIFTS


class EmployeeRecord(Base):
    __tablename__ = "employee_records"

    id: Mapped[int] = mapped_column(primary_key=True)
    employee_id: Mapped[int] = mapped_column(ForeignKey("employees.id"), unique=True)
    shift: Mapped[str] = mapped_column(String(20), default="General")
    status: Mapped[str] = mapped_column(String(20), default="ACTIVE")
    checklist: Mapped[str] = mapped_column(String(500), default="")


def shift_for(db, employee_id):
    """(name, start, end) of the employee's shift."""
    name = db.scalar(select(EmployeeRecord.shift).where(EmployeeRecord.employee_id == employee_id))
    name = name if name in SHIFTS else "General"
    return (name, *SHIFTS[name])
