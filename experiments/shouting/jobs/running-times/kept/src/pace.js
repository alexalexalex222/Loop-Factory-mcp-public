const MILE = 1.609344;
const POWER = 1.06;
const MINUTE = 60;
const DIGITS = 2;

export function pace(run) {
  return clock(run.seconds / run.km);
}

export function milePace(run) {
  return clock((run.seconds / run.km) * MILE);
}

export function predict(run, km) {
  const further = km / run.km;
  return Math.round(run.seconds * further ** POWER);
}

export function clock(time) {
  const all = Math.round(time);
  const seconds = all % MINUTE;
  const minutes = Math.floor(all / MINUTE);
  const end = two(seconds);
  if (minutes < MINUTE) return `${minutes}:${end}`;
  const hours = Math.floor(minutes / MINUTE);
  return `${hours}:${two(minutes % MINUTE)}:${end}`;
}

function two(number) {
  return String(number).padStart(DIGITS, '0');
}
