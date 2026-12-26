from datetime import datetime, timedelta, timezone

import jwt
from pwdlib import PasswordHash

from app.core.config import settings

hasher = PasswordHash.recommended()
DUMMY_HASH = hasher.hash("dummy-password")  # keeps unknown-email logins equally slow


def create_token(user_id: int) -> str:
    expires = datetime.now(timezone.utc) + timedelta(minutes=settings.access_token_minutes)
    return jwt.encode({"sub": str(user_id), "exp": expires},
                      settings.jwt_secret_key, algorithm="HS256")


def read_token(token: str) -> int:
    data = jwt.decode(token, settings.jwt_secret_key, algorithms=["HS256"],
                      options={"require": ["sub", "exp"]})
    return int(data["sub"])
