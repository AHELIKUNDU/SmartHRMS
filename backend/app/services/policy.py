"""Leave (sandwich rule) and late-coming policy. Change the values here."""
from datetime import date, datetime, time, timedelta, timezone

IST = timezone(timedelta(hours=5, minutes=30))
POLICY_START = date(2026, 12, 29)  # attendance before this date is not penalised
SHIFT_START, SHIFT_END = time(9, 30), time(18, 30)
SHIFTS = {"General": (SHIFT_START, SHIFT_END), "Morning": (time(7, 0), time(15, 0)),
          "Afternoon": (time(13, 0), time(21, 0))}  # no overnight shifts
GRACE_MINUTES = 15
FREE_GRACE_PER_MONTH = 3
MARKS_PER_DEDUCTION = 3  # every 3rd late mark costs half a day
SEVERE_LATE_MINUTES = 120
EARLY_EXIT_MINUTES = 30


def is_off(day, holidays) -> bool:
    return day.weekday() >= 5 or day in holidays


def days_between(start, end):
    for n in range((end - start).days + 1):
        yield start + timedelta(days=n)


def charged_leave(leave, holidays) -> dict:
    """leave: (kind, start, end). Returns {date: kind}, including sandwiched days."""
    charged = {day: kind for kind, start, end in leave
               for day in days_between(start, end) if not is_off(day, holidays)}
    taken = sorted(charged)
    for first, second in zip(taken, taken[1:]):
        gap = list(days_between(first + timedelta(days=1), second - timedelta(days=1)))
        if gap and all(is_off(day, holidays) for day in gap):
            charged.update(dict.fromkeys(gap, charged[first]))
    return charged


def attendance_marks(days, today, shift_start=SHIFT_START, shift_end=SHIFT_END) -> list:
    """days: dicts with date, first_in, last_out, late_notice, early_notice (working days only)."""
    events, grace, marks, month = [], 0, 0, None

    def add(day, what, deduct=0.0):
        events.append({"date": day, "what": what, "deduct": deduct})

    def late_mark(day, what):
        nonlocal marks
        marks += 1
        add(day, f"{what} (late mark {marks})", 0.5 if marks % MARKS_PER_DEDUCTION == 0 else 0.0)

    for d in sorted(days, key=lambda d: d["date"]):
        day = d["date"]
        if (day.year, day.month) != month:
            month, grace, marks = (day.year, day.month), 0, 0
        start = datetime.combine(day, shift_start, IST)
        late = int((d["first_in"] - start).total_seconds() // 60)
        if late > 0 and not d["late_notice"]:
            if late > SEVERE_LATE_MINUTES:
                add(day, f"Half-day: {late} min late", 0.5)
            elif late <= GRACE_MINUTES and grace < FREE_GRACE_PER_MONTH:
                grace += 1
                add(day, f"Grace used {grace} of {FREE_GRACE_PER_MONTH}: {late} min late")
            else:
                late_mark(day, f"{late} min late")
        if day < today and d["last_out"] and not d["early_notice"]:
            early = int((datetime.combine(day, shift_end, IST) - d["last_out"]).total_seconds() // 60)
            if early > EARLY_EXIT_MINUTES:
                late_mark(day, f"Left {early} min early")
    return events
