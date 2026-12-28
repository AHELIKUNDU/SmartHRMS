from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import MetaData, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.permissions import require_roles
from app.core.security import hasher
from app.database.connection import get_db
from app.models import AuditLog, Role, User

router = APIRouter(prefix="/users", tags=["users"])
super_admin = require_roles(Role.SUPER_ADMIN)


class UserEdit(BaseModel):
    email: EmailStr
    password: str | None = Field(default=None, min_length=8)
    is_active: bool


def find(db: Session, user_id: int) -> User:
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(404, "User not found")
    return user


def purge(db, meta, table, ids):
    """Delete rows and whatever depends on them; clear optional links."""
    for child in meta.tables.values():
        for fk in child.foreign_keys:
            if fk.column.table is not table:
                continue
            match = fk.parent.in_(ids)
            if fk.parent.nullable:
                db.execute(child.update().where(match).values({fk.parent.name: None}))
            else:
                child_ids = db.scalars(select(child.c.id).where(match)).all()
                if child_ids:
                    purge(db, meta, child, child_ids)
    db.execute(table.delete().where(table.c.id.in_(ids)))


@router.get("", dependencies=[Depends(super_admin)])
def list_users(db: Session = Depends(get_db)):
    return [{"id": u.id, "email": u.email, "role": u.role, "is_active": u.is_active}
            for u in db.scalars(select(User).order_by(User.email))]


@router.patch("/{user_id}")
def edit_user(user_id: int, data: UserEdit, db: Session = Depends(get_db),
              admin: User = Depends(super_admin)):
    user = find(db, user_id)
    if user.role == Role.SUPER_ADMIN and not data.is_active:
        raise HTTPException(400, "A super admin cannot be deactivated")
    user.email = data.email.lower()
    user.is_active = data.is_active
    if data.password:
        user.password_hash = hasher.hash(data.password)
    db.add(AuditLog(user_id=admin.id, action="EDIT_USER"))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "That email is already in use")
    return {"status": "ok"}


@router.delete("/{user_id}")
def delete_user(user_id: int, db: Session = Depends(get_db),
                admin: User = Depends(super_admin)):
    if find(db, user_id).role == Role.SUPER_ADMIN:
        raise HTTPException(400, "A super admin cannot be deleted")
    meta = MetaData()
    meta.reflect(bind=db.connection())
    employees = meta.tables["employees"]
    ids = db.scalars(select(employees.c.id).where(employees.c.user_id == user_id)).all()
    if ids:
        purge(db, meta, employees, ids)
    purge(db, meta, meta.tables["users"], [user_id])
    db.add(AuditLog(user_id=admin.id, action="DELETE_USER"))
    db.commit()
    return {"status": "ok"}
