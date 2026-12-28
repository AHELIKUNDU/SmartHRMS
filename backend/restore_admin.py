from sqlalchemy import select

from app.database.connection import SessionLocal
from app.models import Role, User

email = input("Admin email: ").strip().lower()
with SessionLocal() as db:
    user = db.scalar(select(User).where(User.email == email))
    if not user:
        raise SystemExit("No such account")
    user.role = Role.SUPER_ADMIN
    db.commit()
    print("Super admin restored")
