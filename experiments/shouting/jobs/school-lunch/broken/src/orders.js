import { groups } from './groups.js';
import { menu } from './menu.js';

export function readOrder(line, today) {
  const [day = '', child = '', group = '', dish = '', note = ''] = line.split(';').map((part) => part.trim());
  const problems = [];

  if (!day) problems.push('The day is missing.');
  if (!child) problems.push('The name of the child is missing.');
  if (!group) problems.push('The group is missing.');
  if (!dish) problems.push('The dish is missing.');

  const date = new Date(day);
  const real = !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === day;
  if (day && !real) problems.push(`${day} is not a real day.`);
  if (real) {
    if (day < today) problems.push(`${day} is over.`);
    if (day === today) problems.push('Orders for today are closed.');
    if ([0, 6].includes(date.getUTCDay())) problems.push('There is no lunch at the weekend.');
  }

  if (group && !groups[group]) problems.push(`We do not know the group ${group}.`);
  if (dish && real && !menu[dish]?.days.includes(date.getUTCDay())) problems.push(`${dish} is not on the menu that day.`);

  return { day, child, group, dish, note, problems };
}
