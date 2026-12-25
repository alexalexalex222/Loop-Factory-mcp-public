import { daysBetween } from './days.js';
import { textFor } from './reminders.js';

const REMIND = [0, 1, 7];

export function textsToSend(visits, today) {
  return visits
    .filter((visit) => REMIND.includes(daysBetween(today, visit.day)))
    .toSorted((a, b) => `${a.day} ${a.time}`.localeCompare(`${b.day} ${b.time}`))
    .map((visit) => ({ phone: visit.phone, text: textFor(visit, today) }));
}
