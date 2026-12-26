from uuid import uuid4

from fastapi.testclient import TestClient

from app.database.connection import SessionLocal
from app.main import app
from app.models import Department, Employee


def test_create_and_deactivate_employee(client_for):
    hr = client_for("hr_admin")
    dept = hr.post("/api/v1/departments", json={"name": f"Test-{uuid4().hex[:8]}"}).json()
    email = f"{uuid4().hex}@example.com"
    body = {"full_name": "Test Person", "designation": "Tester", "department_id": dept["id"],
            "email": email, "password": "test-password"}
    created = hr.post("/api/v1/employees", json=body)
    assert created.status_code == 201
    try:
        update = {**body, "is_active": False}
        assert hr.put(f"/api/v1/employees/{created.json()['id']}", json=update).status_code == 200
        login = TestClient(app).post("/api/v1/auth/login",
                                     data={"username": email, "password": "test-password"})
        assert login.status_code == 401
    finally:
        with SessionLocal() as db:
            employee = db.get(Employee, created.json()["id"])
            user = employee.user
            db.delete(employee)
            db.flush()
            db.delete(user)
            db.delete(db.get(Department, dept["id"]))
            db.commit()


def test_employee_cannot_list(client_for):
    assert client_for("employee").get("/api/v1/employees").status_code == 403
