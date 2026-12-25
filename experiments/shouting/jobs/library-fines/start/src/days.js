const DAY = 86_400_000;
const closed = ['2026-01-01', '2026-04-03', '2026-04-06', '2026-12-25', '2026-12-26'];

export function isOpen(day) {
  return new Date(day).getUTCDay() !== 0 && !closed.includes(day);
}

export function daysBetween(from, to) {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY);
}

export function addDays(day, count) {
  return new Date(Date.parse(day) + count * DAY).toISOString().slice(0, 10);
}
