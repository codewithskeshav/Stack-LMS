export function getReminderDaysAhead() {
  const n = Number(process.env.REMINDER_DAYS_AHEAD);
  return Number.isFinite(n) && n >= 0 ? n : 3;
}

/** End of today in local-ish UTC for range queries */
export function endOfToday() {
  const d = new Date();
  d.setUTCHours(23, 59, 59, 999);
  return d;
}

/** Start of today UTC midnight */
export function startOfToday() {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

export function dueSoonUpperBound(daysAhead) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysAhead);
  d.setUTCHours(23, 59, 59, 999);
  return d;
}
