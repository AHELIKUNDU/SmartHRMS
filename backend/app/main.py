import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from fastapi.responses import RedirectResponse, Response
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.v1 import (analytics, approvals, attendance, auth, dashboard, departments, devices,
                        employees, leaves, requests)
from app.database.connection import SessionLocal, get_db
from app.services.attendance_engine import sweep
from app.services.notification_service import send_pending


def run_jobs():
    with SessionLocal() as db:
        sweep(db)
    with SessionLocal() as db:
        send_pending(db)


async def run_forever():
    while True:
        try:
            await asyncio.to_thread(run_jobs)
        except Exception:
            logging.exception("Background job failed")
        await asyncio.sleep(15)


@asynccontextmanager
async def lifespan(app):
    task = asyncio.create_task(run_forever())
    yield
    task.cancel()


app = FastAPI(title="SmartHRMS", lifespan=lifespan)
for module in (auth, departments, employees, attendance, devices, approvals, dashboard, requests, leaves, analytics):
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


from app.api.v1 import users  # noqa: E402

app.include_router(users.router, prefix="/api/v1")


from app.api.v1 import workforce  # noqa: E402

app.include_router(workforce.router, prefix="/api/v1")


from app.api.v1 import profile  # noqa: E402

app.include_router(profile.router, prefix="/api/v1")


from app.api.v1 import password_reset  # noqa: E402

app.include_router(password_reset.router, prefix="/api/v1")


from app.api.v1 import me  # noqa: E402

app.include_router(me.router, prefix="/api/v1")


from app.api.v1 import orbit  # noqa: E402

app.include_router(orbit.router, prefix="/api/v1")


from app.api.v1 import breaks  # noqa: E402

app.include_router(breaks.router, prefix="/api/v1")

from app.api.v1 import locations
app.include_router(locations.router, prefix="/api/v1")


from app.api.v1 import directory  # noqa: E402

app.include_router(directory.router, prefix="/api/v1")


from app.api.v1 import hub  # noqa: E402

app.include_router(hub.router, prefix="/api/v1")
