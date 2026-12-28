from datetime import date

from app.services.calendar_rules import day_type


def test_saturdays():
    assert day_type(date(2027, 3, 6)) == "OFF"
    assert day_type(date(2027, 3, 13)).startswith("HALF")
    assert day_type(date(2027, 3, 20)) == "OFF"
