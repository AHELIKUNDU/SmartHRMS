from conftest import client_as


def test_leave_counts_weekdays_and_needs_manager(make_employee):
    manager_id, manager_user = make_employee("manager")
    _, user_id = make_employee(manager_id=manager_id)
    client = client_as(user_id)
    body = {"kind": "CASUAL", "start_date": "2027-03-05", "end_date": "2027-03-08",
            "reason": "Family function"}
    assert client.post("/api/v1/leaves", json=body).json()["days"] == 2  # Fri and Mon
    assert client.post("/api/v1/leaves", json=body).status_code == 409
    leave_id = client.get("/api/v1/leaves").json()["items"][0]["id"]
    url = f"/api/v1/leaves/{leave_id}/decide"
    assert client.post(url, json={"approve": True}).status_code == 403
    assert client_as(manager_user).post(url, json={"approve": True}).status_code == 200
