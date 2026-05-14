/**
 * @param {Date} dueDate
 * @param {Date} returnDate
 * @param {number} finePerDay
 */
export function computeFine(dueDate, returnDate, finePerDay) {
  const due = new Date(dueDate);
  const ret = new Date(returnDate);
  const dueDay = new Date(due.getFullYear(), due.getMonth(), due.getDate());
  const retDay = new Date(ret.getFullYear(), ret.getMonth(), ret.getDate());
  const msPerDay = 86400000;
  const lateDays = Math.floor((retDay - dueDay) / msPerDay);
  if (lateDays <= 0) return 0;
  return Math.round(lateDays * finePerDay * 100) / 100;
}

export function getFinePerDay() {
  const n = Number(process.env.FINE_PER_DAY);
  return Number.isFinite(n) && n >= 0 ? n : 1;
}

export function getDefaultLoanDays() {
  const n = Number(process.env.DEFAULT_LOAN_DAYS);
  return Number.isFinite(n) && n > 0 ? n : 14;
}
