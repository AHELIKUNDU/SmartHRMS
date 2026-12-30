from datetime import date, time

def get_saturday_occurrence(d: date) -> int:
    """Returns 1, 2, 3, 4, or 5 for a Saturday's occurrence in its month; 0 if not Saturday."""
    if d.weekday() != 5:  # Monday=0 ... Saturday=5, Sunday=6
        return 0
    return (d.day - 1) // 7 + 1

def get_day_schedule(d: date, holiday_dates: set[date] | None = None) -> dict:
    """
    Returns shift rules for any calendar date:
    - Sundays: Weekly Off
    - 1st, 3rd (and 5th) Saturdays: Weekly Off
    - 2nd & 4th Saturdays: Half-day shift 10:00 AM - 03:00 PM (30 min break, 270 min effective)
    - Mon-Fri: Full shift 09:30 AM - 06:30 PM (60 min break, 480 min effective)
    """
    if holiday_dates and d in holiday_dates:
        return {"type": "HOLIDAY", "is_working_day": False, "expected_effective_mins": 0}

    if d.weekday() == 6:
        return {"type": "WEEKLY_OFF", "is_working_day": False, "expected_effective_mins": 0}

    if d.weekday() == 5:
        occ = get_saturday_occurrence(d)
        if occ in (2, 4):
            return {
                "type": "HALF_DAY_SATURDAY",
                "is_working_day": True,
                "shift_start": time(10, 0),
                "shift_end": time(15, 0),
                "grace_minutes": 15,
                "break_minutes": 30,
                "gross_minutes": 300,
                "expected_effective_mins": 270,
                "label": f"{occ}{'nd' if occ == 2 else 'th'} Saturday (10:00 AM – 3:00 PM)",
            }
        return {"type": "WEEKLY_OFF", "is_working_day": False, "expected_effective_mins": 0}

    return {
        "type": "FULL_DAY",
        "is_working_day": True,
        "shift_start": time(9, 30),
        "shift_end": time(18, 30),
        "grace_minutes": 15,
        "break_minutes": 60,
        "gross_minutes": 540,
        "expected_effective_mins": 480,
        "label": "Regular Shift (09:30 AM – 06:30 PM)",
    }

def is_non_working_day(d: date, holiday_dates: set[date] | None = None) -> bool:
    """Used by sandwich-leave and absence checks."""
    return not get_day_schedule(d, holiday_dates)["is_working_day"]
