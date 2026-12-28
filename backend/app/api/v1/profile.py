from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.permissions import current_user
from app.core.security import hasher
from app.database.connection import get_db
from app.models import Profile, User

router = APIRouter(prefix="/profile", tags=["profile"])
FIELDS = ("phone", "address", "emergency_contact")


class Contact(BaseModel):
    phone: str = Field(default="", max_length=20, pattern=r"^[0-9+() -]*$")
    address: str = Field(default="", max_length=255)
    emergency_contact: str = Field(default="", max_length=100)


class PasswordChange(BaseModel):
    current_password: str = Field(max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


def matches(password: str, stored: str) -> bool:
    # works whichever argument order the hashing library uses
    for args in ((password, stored), (stored, password)):
        try:
            if hasher.verify(*args):
                return True
        except Exception:
            pass
    return False


@router.get("")
def read(db: Session = Depends(get_db), user: User = Depends(current_user)):
    row = db.scalar(select(Profile).where(Profile.user_id == user.id))
    return {name: getattr(row, name) if row else "" for name in FIELDS}


@router.put("")
def update(data: Contact, db: Session = Depends(get_db), user: User = Depends(current_user)):
    row = db.scalar(select(Profile).where(Profile.user_id == user.id))
    if not row:
        row = Profile(user_id=user.id)
        db.add(row)
    for name in FIELDS:
        setattr(row, name, getattr(data, name).strip())
    db.commit()
    return {"status": "ok"}


@router.post("/password")
def change_password(data: PasswordChange, db: Session = Depends(get_db),
                    user: User = Depends(current_user)):
    account = db.get(User, user.id)
    if not matches(data.current_password, account.password_hash):
        raise HTTPException(400, "Current password is wrong")
    account.password_hash = hasher.hash(data.new_password)
    db.commit()
    return {"status": "ok"}
