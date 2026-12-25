import { readFileSync } from 'node:fs';

const file = new URL('../data/clubs.json', import.meta.url);
export const clubs = JSON.parse(readFileSync(file, 'utf8'));

export function clubNamed(name) {
  return clubs.find((club) => club.name === name);
}
