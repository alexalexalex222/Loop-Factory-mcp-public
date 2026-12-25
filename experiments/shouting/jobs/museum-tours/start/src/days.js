const DAY = 86_400_000;
const weekDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function daysBetween(from, to) {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY);
}

export function weekDay(day) {
  return weekDays[new Date(day).getUTCDay()];
}
