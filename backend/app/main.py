from fastapi import Depends, FastAPI
from fastapi.responses import RedirectResponse, Response
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.v1 import attendance, auth, departments, devices, employees
from app.database.connection import get_db

app = FastAPI(title="SmartHRMS")
for module in (auth, departments, employees, attendance, devices):
    app.include_router(module.router, prefix="/api/v1")


@app.get("/api/v1/health")
def health(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))
    return {"status": "ok", "database": "connected"}


@app.get("/", include_in_schema=False)
def root():
    return RedirectResponse("/docs")


@app.get("/favicon.ico", include_in_schema=False)
def favicon():
    return Response(status_code=204)