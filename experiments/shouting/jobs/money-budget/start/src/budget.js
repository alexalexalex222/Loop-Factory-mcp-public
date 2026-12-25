import { readFileSync } from 'node:fs';

const file = new URL('../data/budget.json', import.meta.url);
export const budget = JSON.parse(readFileSync(file, 'utf8'));

export function limitOf(name) {
  const category = budget.find((one) => one.name === name);
  if (!category) throw new Error(`The budget has no ${name}`);
  return category.limit;
}
