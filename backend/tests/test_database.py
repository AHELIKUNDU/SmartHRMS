from uuid import uuid4


from app.database.connection import SessionLocal
from app.models import Department



def test_create_and_read_department(client_for):
    client = client_for("super_admin")
    name = f"Test-{uuid4().hex[:8]}"
    created = client.post("/api/v1/departments", json={"name": name})
    assert created.status_code == 201
    try:
        names = [d["name"] for d in client.get("/api/v1/departments").json()]
        assert name in names
        assert client.post("/api/v1/departments", json={"name": name}).status_code == 409
    finally:
        with SessionLocal() as db:
            db.delete(db.get(Department, created.json()["id"]))
            db.commit()
