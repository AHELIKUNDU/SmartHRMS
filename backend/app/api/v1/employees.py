from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.permissions import current_user, require_roles
from app.core.security import hasher
from app.database.connection import get_db
from app.models import Department, Employee, Role, User
from app.schemas.employee import EmployeeCreate, EmployeeOut, EmployeeUpdate

router = APIRouter(prefix="/employees", tags=["employees"])
admin = require_roles(Role.SUPER_ADMIN, Role.HR_ADMIN)


def own_profile(db: Session, user: User):
    return db.scalar(select(Employee).where(Employee.user_id == user.id))


def check_links(db: Session, data, employee_id=None):
    if not db.get(Department, data.department_id):
        raise HTTPException(400, "Department not found")
    if data.manager_id is None:
        return
    manager = db.get(Employee, data.manager_id)
    if not manager or manager.role != Role.MANAGER or not manager.is_active:
        raise HTTPException(400, "Choose an active manager")
    while manager:  # block reporting loops
        if manager.id == employee_id:
            raise HTTPException(400, "This would create a reporting loop")
        manager = db.get(Employee, manager.manager_id) if manager.manager_id else None


@router.get("/me", response_model=EmployeeOut)
def my_profile(db: Session = Depends(get_db), user: User = Depends(current_user)):
    employee = own_profile(db, user)
    if not employee:
        raise HTTPException(404, "No employee profile")
    return employee


@router.get("", response_model=list[EmployeeOut])
def list_employees(db: Session = Depends(get_db), user: User = Depends(
        require_roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.MANAGER))):
    query = select(Employee).order_by(Employee.id)
    if user.role == Role.MANAGER:  # managers see only their direct team
        me = own_profile(db, user)
        if not me:
            return []
        query = query.where(Employee.manager_id == me.id)
    return db.scalars(query).all()


@router.post("", response_model=EmployeeOut, status_code=201, dependencies=[Depends(admin)])
def create_employee(data: EmployeeCreate, db: Session = Depends(get_db)):
    check_links(db, data)
    user = User(email=data.email.lower(), role=data.role,
                password_hash=hasher.hash(data.password))
    employee = Employee(user=user, **data.model_dump(exclude={"email", "password", "role"}))
    db.add(employee)
    try:
        db.flush()
        employee.employee_code = f"EMP-{employee.id:04d}"
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Email already registered")
    return employee


@router.put("/{employee_id}", response_model=EmployeeOut, dependencies=[Depends(admin)])
def update_employee(employee_id: int, data: EmployeeUpdate, db: Session = Depends(get_db)):
    employee = db.get(Employee, employee_id)
    if not employee:
        raise HTTPException(404, "Employee not found")
    check_links(db, data, employee_id)
    for key, value in data.model_dump(exclude={"is_active"}).items():
        setattr(employee, key, value)
    employee.user.is_active = data.is_active
    db.commit()
    db.refresh(employee)
    return employee
