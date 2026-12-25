const read = (date) => new Date(`${date}T00:00:00Z`);
const write = (day) => day.toISOString().slice(0, 10);

export const dayOfMonth = (date) => read(date).getUTCDate();

export function addDays(date, days) {
  const day = read(date);
  day.setUTCDate(day.getUTCDate() + days);
  return write(day);
}

/** Day `wanted` of the month some months later, or the last day of that month if it is shorter. */
export function addMonths(date, months, wanted = dayOfMonth(date)) {
  const day = read(date);
  day.setUTCDate(1);
  day.setUTCMonth(day.getUTCMonth() + months);
  const last = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + 1, 0)).getUTCDate();
  day.setUTCDate(Math.min(wanted, last));
  return write(day);
}
