import hashlib
import logging
import os
import secrets
import smtplib
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from pathlib import Path

from dotenv import dotenv_values
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.security import hasher
from app.database.connection import get_db
from app.models import PasswordReset, User

router = APIRouter(prefix="/password", tags=["password reset"])
LIFETIME = timedelta(minutes=15)


class Forgot(BaseModel):
    email: str = Field(max_length=254)


class Reset(Forgot):
    code: str = Field(max_length=64)
    new_password: str = Field(min_length=8, max_length=128)


def digest(code: str) -> str:
    return hashlib.sha256(code.encode()).hexdigest()


def send_code(to: str, code: str):
    env = {**dotenv_values(Path(__file__).parents[3] / ".env"), **os.environ}
    message = EmailMessage()
    message["Subject"] = "SmartHRMS password reset code"
    message["From"] = env.get("SMTP_USERNAME")
    message["To"] = to
    message.set_content(f"Your reset code is: {code}\n\nIt expires in 15 minutes. "
                        "If you didn't ask for it, ignore this email.")
    try:
        with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=15) as smtp:
            smtp.login(env["SMTP_USERNAME"], env["SMTP_PASSWORD"])
            smtp.send_message(message)
        logging.warning("Reset email sent")
    except Exception:
        logging.exception("Reset email failed")


def find(db: Session, email: str):
    return db.scalar(select(User).where(func.lower(User.email) == email.strip().lower(),
                                        User.is_active))


def utc(value: datetime) -> datetime:
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


@router.post("/forgot")
def forgot(data: Forgot, tasks: BackgroundTasks, db: Session = Depends(get_db)):
    user = find(db, data.email)
    if user:
        now = datetime.now(timezone.utc)
        row = db.scalar(select(PasswordReset).where(PasswordReset.user_id == user.id))
        # at most one email a minute
        if not row or utc(row.expires_at) - LIFETIME < now - timedelta(minutes=1):
            code = secrets.token_urlsafe(8)
            if not row:
                row = PasswordReset(user_id=user.id)
                db.add(row)
            row.code_hash, row.expires_at = digest(code), now + LIFETIME
            db.commit()
            tasks.add_task(send_code, user.email, code)
    # same answer either way, so nobody can find out which emails exist
    return {"message": "If that account exists, a code has been emailed"}


@router.post("/reset")
def reset(data: Reset, db: Session = Depends(get_db)):
    user = find(db, data.email)
    row = user and db.scalar(select(PasswordReset).where(PasswordReset.user_id == user.id))
    if (not row or utc(row.expires_at) < datetime.now(timezone.utc)
            or not secrets.compare_digest(row.code_hash, digest(data.code.strip()))):
        raise HTTPException(400, "Wrong or expired code")
    user.password_hash = hasher.hash(data.new_password)
    db.delete(row)
    db.commit()
    return {"message": "Password changed"}
