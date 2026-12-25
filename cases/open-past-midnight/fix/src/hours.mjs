import { addDays, minutes, shortName } from './days.mjs';

const DAY = 24 * 60;

/** The hours we keep on a date: [opens, closes], or null when we stay closed. */
export function hoursOn(place, date) {
  if (place.special && date in place.special) return place.special[date];
  return place.week[shortName(date)] ?? null;
}

/**
 * The opening we are in right now: when it closes, and how many minutes that is away.
 * It can be last night's. Null when we are closed.
 */
export function openNow(place, date, time) {
  for (const daysAgo of [0, 1]) {
    const hours = hoursOn(place, addDays(date, -daysAgo));
    if (!hours) continue;
    let [opens, closes] = hours.map(minutes);
    if (closes < opens) closes += DAY;
    const now = minutes(time) + daysAgo * DAY;
    if (now >= opens && now < closes) return { closes: hours[1], minutesLeft: closes - now };
  }
  return null;
}

export const isOpen = (place, date, time) => openNow(place, date, time) !== null;
