def day_type(day):
    if day.weekday() == 6:
        return "OFF"
    if day.weekday() == 5:
        week = (day.day - 1) // 7 + 1
        if week in (1, 3):
            return "OFF"
        if week in (2, 4):
            return "HALF (10 AM to 3 PM)"
    return "FULL"
