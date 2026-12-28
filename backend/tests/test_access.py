from uuid import uuid4

from conftest import client_as
from fastapi.testclient import TestClient

from app.main import app


def test_manager_sees_and_approves_only_own_team(make_employee):
    manager_id, manager_user = make_employee("manager")
    mine, _ = make_employee(manager_id=manager_id)
    other, _ = make_employee()
    client = client_as(manager_user)
    assert [p["id"] for p in client.get("/api/v1/dashboard").json()["team"]] == [mine]
    body = {"employee_id": other, "kind": "BREAK", "minutes": 15}
    assert client.post("/api/v1/approvals", json=body).status_code == 403


def test_employee_cannot_approve_or_see_others(make_employee):
    employee_id, user_id = make_employee()
    client = client_as(user_id)
    assert client.get("/api/v1/dashboard").json()["team"] == []
    assert client.get("/api/v1/devices").status_code == 403
    body = {"employee_id": employee_id, "kind": "MEETING", "minutes": 60}
    assert client.post("/api/v1/approvals", json=body).status_code == 403


def test_duplicate_device_event_is_ignored(make_employee):
    _, user_id = make_employee()
    client = client_as(user_id)
    token = client.post("/api/v1/devices/register",
                        json={"device_uid": str(uuid4()), "name": "Test"}).json()["device_token"]
    body = {"event_uid": str(uuid4()), "event_type": "LAPTOP_SLEEP",
            "event_time": "2026-01-01T00:00:00Z", "idle_seconds": 0}
    headers = {"X-Device-Token": token}
    results = [client.post("/api/v1/devices/events", json=body, headers=headers).json()["result"]
               for _ in range(2)]
    assert results == ["recorded", "duplicate"]


def test_repeated_wrong_password_is_blocked():
    form = {"username": f"{uuid4().hex}@example.com", "password": "wrong-password"}
    codes = [TestClient(app).post("/api/v1/auth/login", data=form).status_code for _ in range(6)]
    assert codes == [401] * 5 + [429]
