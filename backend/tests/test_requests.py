from datetime import datetime, timezone

from conftest import client_as


def test_only_the_manager_decides(make_employee):
    manager_id, manager_user = make_employee("manager")
    _, user_id = make_employee(manager_id=manager_id)
    _, stranger = make_employee("manager")
    body = {"kind": "MEETING", "note": "Client call", "minutes": 30,
            "start_time": datetime.now(timezone.utc).isoformat()}
    created = client_as(user_id).post("/api/v1/requests", json=body).json()
    url = f"/api/v1/requests/{created['id']}/decide"
    assert client_as(user_id).post(url, json={"approve": True}).status_code == 403
    assert client_as(stranger).post(url, json={"approve": True}).status_code == 403
    assert client_as(manager_user).post(url, json={"approve": True}).status_code == 200
    assert client_as(manager_user).post(url, json={"approve": True}).status_code == 409
