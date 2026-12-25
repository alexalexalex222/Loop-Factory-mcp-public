const DAY = 24 * 60 * 60 * 1000;

export function overlap(one, other) {
  return one.from < other.to && other.from < one.to;
}

export function nightsBetween(from, to) {
  return asDay(to) - asDay(from);
}

function asDay(date) {
  return Date.parse(date) / DAY;
}
