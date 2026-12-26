from sqlalchemy import select

from app.core.security import hasher
from app.database.connection import SessionLocal
from app.models import Role, User

email = input("Admin email: ").strip().lower()
password = input("New password (8+ characters, visible): ")
if len(password) < 8:
    raise SystemExit("Password is too short")

with SessionLocal() as db:
    user = db.scalar(select(User).where(User.email == email))
    if not user:
        user = User(email=email)
        db.add(user)
    user.password_hash = hasher.hash(password)
    user.role = Role.SUPER_ADMIN
    user.is_active = True
    db.commit()
    print("Ready. Log in with:", email)
