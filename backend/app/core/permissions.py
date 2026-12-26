import jwt
from fastapi import Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.core.security import read_token
from app.database.connection import get_db
from app.models import User

oauth2 = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")


def current_user(token: str = Depends(oauth2), db: Session = Depends(get_db)) -> User:
    error = HTTPException(401, "Please log in again", {"WWW-Authenticate": "Bearer"})
    try:
        user = db.get(User, read_token(token))
    except (jwt.InvalidTokenError, ValueError):
        raise error
    if not user or not user.is_active:
        raise error
    return user


def require_roles(*roles):
    def check(user: User = Depends(current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(403, "You do not have permission")
        return user
    return check
