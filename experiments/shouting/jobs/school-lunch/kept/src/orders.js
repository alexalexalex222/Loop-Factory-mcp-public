import { groups } from './groups.js';
import { menu } from './menu.js';
import { words } from './words.js';

const parts = ['day', 'child', 'group', 'dish'];

function weekDay(day) {
  const date = new Date(day);
  const real = !Number.isNaN(date.getTime()) && date.toISOString().startsWith(day);
  return real && day.length === 10 ? date.getUTCDay() : null;
}

function dayProblem(day, today) {
  const onDay = weekDay(day);
  if (onDay === null) return words.badDay(day);
  if (day < today) return words.over(day);
  if (day === today) return words.tooLate;
  return onDay === 0 || onDay === 6 ? words.weekend(day) : null;
}

export function readOrder(line, today) {
  const [day = '', child = '', group = '', dish = '', note = ''] = line.split(';').map((part) => part.trim());
  const order = { day, child, group, dish, note };
  const problems = parts.filter((part) => !order[part]).map((part) => words.missing(words.parts[part]));
  const wrongDay = day && dayProblem(day, today);
  if (wrongDay) problems.push(wrongDay);
  if (group && !groups[group]) problems.push(words.noGroup(group));
  if (dish && !wrongDay && !menu[dish]?.days.includes(weekDay(day))) problems.push(words.notOnMenu(order));
  return { ...order, problems };
}
