import { yearText } from './years.js';

export function hallText(hall, items) {
  const here = items
    .filter((item) => item.hall === hall)
    .toSorted((a, b) => a.year - b.year)
    .map((item) => `${yearText(item.year)}: ${item.title}`);
  if (!here.length) {
    return `Welcome to the ${hall} hall. It is empty for now.`;
  }
  return [
    `Welcome to the ${hall} hall.`,
    'Take your time, and ask us anything.',
    'From the oldest thing to the newest, you can see:',
    ...here
  ].join('\n');
}
