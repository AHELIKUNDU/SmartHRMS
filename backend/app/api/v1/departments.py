from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.permissions import current_user, require_roles
from app.database.connection import get_db
from app.models import Department, Role
from app.schemas.department import DepartmentCreate, DepartmentOut

router = APIRouter(prefix="/departments", tags=["departments"])


@router.get("", response_model=list[DepartmentOut],
            dependencies=[Depends(current_user)])
def list_departments(db: Session = Depends(get_db)):
    return db.scalars(select(Department).order_by(Department.id)).all()


@router.post("", response_model=DepartmentOut, status_code=201,
             dependencies=[Depends(require_roles(Role.SUPER_ADMIN, Role.HR_ADMIN))])
def create_department(data: DepartmentCreate, db: Session = Depends(get_db)):
    department = Department(name=data.name)
    db.add(department)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Department already exists")
    db.refresh(department)
    return department
