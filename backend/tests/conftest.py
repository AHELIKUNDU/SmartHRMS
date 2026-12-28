from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.engine import make_url

from app.core.config import settings

# Tests use their own database and never send email. This must run before other app imports.
settings.database_url = make_url(settings.database_url).set(
    database="smarthrms_test").render_as_string(hide_password=False)
settings.smtp_username = settings.smtp_password = ""

from app.core.security import create_token, hasher  # noqa: E402
from app.database.base import Base  # noqa: E402
from app.database.connection import SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Department, Employee, User  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def fresh_database():
    assert engine.url.database == "smarthrms_test"
    with engine.begin() as connection:  # only the test database, checked above
        connection.execute(text("DROP SCHEMA public CASCADE"))
        connection.execute(text("CREATE SCHEMA public"))
    Base.metadata.create_all(engine)


def make_user(db, role):
    user = User(email=f"{uuid4().hex}@example.com", role=role,
                password_hash=hasher.hash("test-password"))
    db.add(user)
    db.flush()
    return user


def client_as(user_id):
    return TestClient(app, headers={"Authorization": f"Bearer {create_token(user_id)}"})


@pytest.fixture
def client_for():
    def make(role):
        with SessionLocal() as db:
            user = make_user(db, role)
            db.commit()
            return client_as(user.id)
    return make


@pytest.fixture
def make_employee():
    def make(role="employee", manager_id=None):
        with SessionLocal() as db:
            department = Department(name=uuid4().hex)
            db.add(department)
            db.flush()
            user = make_user(db, role)
            employee = Employee(user_id=user.id, full_name="Test", designation="Tester",
                                employee_code=uuid4().hex[:12], department_id=department.id,
                                manager_id=manager_id)
            db.add(employee)
            db.commit()
            return employee.id, user.id
    return make

