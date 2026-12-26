from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.core.security import create_token, hasher
from app.database.connection import SessionLocal
from app.main import app
from app.models import User


@pytest.fixture
def client_for():
    ids = []

    def make(role):
        with SessionLocal() as db:
            user = User(email=f"{uuid4().hex}@example.com", role=role,
                        password_hash=hasher.hash("test-password"))
            db.add(user)
            db.commit()
            ids.append(user.id)
        return TestClient(app, headers={"Authorization": f"Bearer {create_token(ids[-1])}"})

    yield make
    with SessionLocal() as db:
        for user_id in ids:
            db.delete(db.get(User, user_id))
        db.commit()
