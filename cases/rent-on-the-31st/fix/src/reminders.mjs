import { addDays, addMonths, dayOfMonth } from './dates.mjs';

const NEXT = {
  day: (date, step) => addDays(date, step),
  week: (date, step) => addDays(date, step * 7),
  month: (date, step, day) => addMonths(date, step, day),
  year: (date, step, day) => addMonths(date, step * 12, day)
};

/** `day` is the day of the month somebody asked for. Reminders from older files don't have it. */
const after = ({ every, step, day }, date) => NEXT[every](date, step, day);

export function create({ title, date, every, step = 1 }) {
  if (!NEXT[every]) throw new Error(`Not something that comes back: ${every}`);
  return { title, due: date, every, step, day: dayOfMonth(date) };
}

/** Tick a reminder off. What comes back is due the next time. */
export function done(reminder) {
  const day = reminder.day ?? dayOfMonth(reminder.due);
  return { ...reminder, day, due: after({ ...reminder, day }, reminder.due) };
}

/** The next `count` dates, starting with the one that is due now. */
export function upcoming(reminder, count) {
  const dates = [];
  for (let next = reminder; dates.length < count; next = done(next)) dates.push(next.due);
  return dates;
}

/** Somebody picked another date. */
export function reschedule(reminder, date) {
  return { ...reminder, due: date, day: dayOfMonth(date) };
}
