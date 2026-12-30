export function getSaturdayOccurrence(date) {
  if (date.getDay() !== 6) return 0; // 0 = Sun, 6 = Sat
  return Math.floor((date.getDate() - 1) / 7) + 1;
}

export function getDayShiftConfig(date = new Date()) {
  const dow = date.getDay();

  // Sunday
  if (dow === 0) {
    return {
      isWorkingDay: false,
      isOff: true,
      isHalfDaySat: false,
      label: "Weekly Off (Sunday)",
      shortLabel: "Weekly Off",
      startMins: 0,
      endMins: 0,
      graceMins: 0,
      breakMins: 0,
      targetEffectiveMins: 0,
      targetText: "0h 0m",
      startLabel: "–",
      endLabel: "–",
      breaks: [],
    };
  }

  // Saturday
  if (dow === 6) {
    const occ = getSaturdayOccurrence(date);
    if (occ === 2 || occ === 4) {
      return {
        isWorkingDay: true,
        isOff: false,
        isHalfDaySat: true,
        label: `${occ === 2 ? "2nd" : "4th"} Saturday · 10:00 AM – 3:00 PM`,
        shortLabel: `${occ === 2 ? "2nd" : "4th"} Sat (10–3)`,
        startMins: 10 * 60,        // 10:00 AM
        endMins: 15 * 60,          // 3:00 PM
        graceMins: 15,             // 10:15 AM cutoff
        breakMins: 30,             // 30 mins break
        targetEffectiveMins: 270,  // 4h 30m effective
        targetText: "4h 30m",
        startLabel: "10:00 AM",
        endLabel: "3:00 PM",
        breaks: [
          { label: "Break 12:30–1:00 PM (30m)", start: 12 * 60 + 30, end: 13 * 60 },
        ],
      };
    }

    return {
      isWorkingDay: false,
      isOff: true,
      isHalfDaySat: false,
      label: `Weekly Off (${occ === 1 ? "1st" : occ === 3 ? "3rd" : "5th"} Saturday)`,
      shortLabel: "Weekly Off",
      startMins: 0,
      endMins: 0,
      graceMins: 0,
      breakMins: 0,
      targetEffectiveMins: 0,
      targetText: "0h 0m",
      startLabel: "–",
      endLabel: "–",
      breaks: [],
    };
  }

  // Monday – Friday
  return {
    isWorkingDay: true,
    isOff: false,
    isHalfDaySat: false,
    label: "Regular Shift · 9:30 AM – 6:30 PM",
    shortLabel: "09:30–18:30",
    startMins: 9 * 60 + 30,     // 9:30 AM
    endMins: 18 * 60 + 30,      // 6:30 PM
    graceMins: 15,              // 9:45 AM cutoff
    breakMins: 60,              // 60 mins break
    targetEffectiveMins: 480,   // 8h 0m effective
    targetText: "8h 0m",
    startLabel: "9:30 AM",
    endLabel: "6:30 PM",
    breaks: [
      { label: "Morning break 10:30–10:45", start: 10 * 60 + 30, end: 10 * 60 + 45 },
      { label: "Lunch 1:30–2:00", start: 13 * 60 + 30, end: 14 * 60 },
      { label: "Evening break 5:30–5:45", start: 17 * 60 + 30, end: 17 * 60 + 45 },
    ],
  };
}
