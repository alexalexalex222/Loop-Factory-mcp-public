import { addDays, longName } from './days.mjs';
import { hoursOn, openNow } from './hours.mjs';

export function sign(place, date, time) {
  const opening = openNow(place, date, time);
  if (opening) return `Open until ${opening.closes}`;

  const today = hoursOn(place, date);
  if (today && time < today[0]) return `Closed. Opens today at ${today[0]}`;
  for (let ahead = 1; ahead <= 14; ahead += 1) {
    const day = addDays(date, ahead);
    const hours = hoursOn(place, day);
    if (hours) return `Closed. Opens ${longName(day)} at ${hours[0]}`;
  }
  return 'Closed';
}
