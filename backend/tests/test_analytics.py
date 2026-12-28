from conftest import client_as

from app.database.connection import SessionLocal
from app.models import AttendanceSession


def test_analytics_is_limited_to_the_team(make_employee):
    manager_id, manager_user = make_employee("manager")
    mine, mine_user = make_employee(manager_id=manager_id)
    other, _ = make_employee()
    with SessionLocal() as db:
        db.add_all([AttendanceSession(employee_id=mine), AttendanceSession(employee_id=other)])
        db.commit()
    data = client_as(manager_user).get("/api/v1/analytics").json()
    assert data["daily"][-1]["present"] == 1
    assert client_as(mine_user).get("/api/v1/analytics").status_code == 403
