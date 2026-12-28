"""DoPT 2027 gazetted holidays (Delhi list). Run once: python seed_holidays.py"""
from datetime import date

from app.database.connection import SessionLocal
from app.models import Holiday

DAYS = {"01-26": "Republic Day", "03-10": "Id-ul-Fitr", "03-23": "Holi", "03-26": "Good Friday",
        "04-15": "Ram Navami", "04-19": "Mahavir Jayanti", "05-17": "Id-ul-Zuha",
        "05-20": "Buddha Purnima", "06-16": "Muharram",
        "08-15": "Independence Day and Milad-un-Nabi", "08-25": "Janmashtami",
        "10-02": "Gandhi Jayanti", "10-09": "Dussehra", "10-29": "Diwali",
        "11-14": "Guru Nanak Jayanti", "12-25": "Christmas"}

with SessionLocal() as db:
    for day, name in DAYS.items():
        db.merge(Holiday(day=date.fromisoformat(f"2027-{day}"), name=name))
    db.commit()
print(len(DAYS), "holiday dates saved")
