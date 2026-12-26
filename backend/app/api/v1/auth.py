from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.permissions import current_user, require_roles
from app.core.security import DUMMY_HASH, create_token, hasher
from app.database.connection import get_db
from app.models import Role, User
from app.schemas.auth import UserCreate, UserOut

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login")
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == form.username.strip().lower()))
    valid = hasher.verify(form.password, user.password_hash if user else DUMMY_HASH)
    if not user or not valid or not user.is_active:
        raise HTTPException(401, "Wrong email or password")
    return {"access_token": create_token(user.id), "token_type": "bearer"}


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(current_user)):
    return user


@router.post("/users", response_model=UserOut, status_code=201)
def create_user(data: UserCreate, db: Session = Depends(get_db),
                actor: User = Depends(require_roles(Role.SUPER_ADMIN, Role.HR_ADMIN))):
    if actor.role == Role.HR_ADMIN and data.role not in (Role.MANAGER, Role.EMPLOYEE):
        raise HTTPException(403, "HR can create only managers and employees")
    user = User(email=data.email.lower(), role=data.role,
                password_hash=hasher.hash(data.password))
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Email already registered")
    db.refresh(user)
    return user
