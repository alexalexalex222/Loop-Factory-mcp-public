import { yearText } from './years.js';

export function hallText(hall, items) {
  const here = items.filter((item) => item.hall === hall).toSorted((a, b) => a.year - b.year);
  return `Welcome to the ${hall} hall. Here you can see:\n${here.map((item) => `${item.title} (${yearText(item.year)})`).join('\n')}`;
}
