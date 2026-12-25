const DAY = 24;
const WINTER = [10, 11, 12, 1, 2, 3];
const hours = { gas: 0, leak: DAY, lock: DAY };

export function hoursFor({ kind, month, home }) {
  if (kind !== 'heating') return hours[kind] ?? 7 * DAY;
  const urgent = WINTER.includes(month) || home.length > 0;
  return urgent ? DAY : 3 * DAY;
}
