import { minutes, shortName } from './days.mjs';

/** The hours we keep on a date: [opens, closes], or null when we stay closed. */
export function hoursOn(place, date) {
  if (place.special && date in place.special) return place.special[date];
  return place.week[shortName(date)] ?? null;
}

export function isOpen(place, date, time) {
  const hours = hoursOn(place, date);
  if (!hours) return false;
  const [opens, closes] = hours.map(minutes);
  const now = minutes(time);
  if (closes < opens) return now >= opens;
  return now >= opens && now < closes;
}
