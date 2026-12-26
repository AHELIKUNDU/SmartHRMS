from fastapi.testclient import TestClient

from app.main import app


def test_login_required():
    assert TestClient(app).get("/api/v1/departments").status_code == 401


def test_employee_cannot_create(client_for):
    client = client_for("employee")
    assert client.get("/api/v1/auth/me").json()["role"] == "employee"
    assert client.post("/api/v1/departments", json={"name": "X"}).status_code == 403


def test_hr_cannot_create_super_admin(client_for):
    body = {"email": "boss@example.com", "password": "long-password", "role": "super_admin"}
    assert client_for("hr_admin").post("/api/v1/auth/users", json=body).status_code == 403
