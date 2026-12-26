"""Run once: python create_admin.py"""
from getpass import getpass

from app.core.security import hasher
from app.database.connection import SessionLocal
from app.models import Role, User
from app.schemas.auth import UserCreate

data = UserCreate(email=input("Admin email: "),
                  password=getpass("Password (8+ characters): "), role=Role.SUPER_ADMIN)
with SessionLocal() as db:
    db.add(User(email=data.email.lower(), role=data.role,
                password_hash=hasher.hash(data.password)))
    db.commit()
print("Super admin created")
