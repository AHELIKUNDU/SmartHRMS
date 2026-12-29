from datetime import datetime, timedelta, timezone
from math import asin, cos, radians, sin, sqrt

from fastapi import HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select

from app.models import WorkLocation


class Position(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    accuracy: float = Field(ge=0)


def today():
    return datetime.now(timezone(timedelta(hours=5, minutes=30))).date()


def active_location(db, employee_id):
    """Exactly one place is valid: today's approved WFH, otherwise the assigned office."""
    mine = select(WorkLocation).where(WorkLocation.employee_id == employee_id,
                                      WorkLocation.status == "APPROVED")
    home = db.scalar(mine.where(WorkLocation.kind == "WFH", WorkLocation.start_date <= today(),
                                WorkLocation.end_date >= today()).limit(1))
    office = select(WorkLocation).where(WorkLocation.kind == "OFFICE",
                                        WorkLocation.status == "APPROVED")
    return home or db.scalar(office.order_by(WorkLocation.id.desc()).limit(1))


def distance_m(a, b, c, d):
    a, b, c, d = map(radians, (a, b, c, d))
    h = sin((c - a) / 2) ** 2 + cos(a) * cos(c) * sin((d - b) / 2) ** 2
    return 12742000 * asin(sqrt(h))


def check_location(db, employee_id, where: Position):
    place = active_location(db, employee_id)
    if not place:
        raise HTTPException(403, "No work location assigned. Ask HR")
    if where.accuracy > 1000:
        raise HTTPException(403, "Location is too imprecise. Turn on Wi-Fi and try again")
    away = distance_m(where.latitude, where.longitude, place.latitude, place.longitude)
    if away > place.radius_m + min(where.accuracy, 100):
        raise HTTPException(403, f"You are {int(away)} m from {place.name}")
