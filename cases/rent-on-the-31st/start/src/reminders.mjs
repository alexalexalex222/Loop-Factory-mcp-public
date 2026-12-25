import { addDays, addMonths } from './dates.mjs';

const NEXT = {
  day: (date, step) => addDays(date, step),
  week: (date, step) => addDays(date, step * 7),
  month: (date, step) => addMonths(date, step),
  year: (date, step) => addMonths(date, step * 12)
};

export function create({ title, date, every, step = 1 }) {
  if (!NEXT[every]) throw new Error(`Not something that comes back: ${every}`);
  return { title, due: date, every, step };
}

/** Tick a reminder off. What comes back is due the next time. */
export function done(reminder) {
  return { ...reminder, due: NEXT[reminder.every](reminder.due, reminder.step) };
}

/** The next `count` dates, starting with the one that is due now. */
export function upcoming(reminder, count) {
  const dates = [];
  for (let date = reminder.due; dates.length < count; date = NEXT[reminder.every](date, reminder.step)) {
    dates.push(date);
  }
  return dates;
}

/** Somebody picked another date. */
export function reschedule(reminder, date) {
  return { ...reminder, due: date };
}
