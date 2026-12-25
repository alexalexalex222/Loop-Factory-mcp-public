import { FACES, sum } from './score.js';

const EXTRA = 35;
const EXTRA_FROM = 63;
const UPPER = Object.keys(FACES);
const LOWER = ['three alike', 'four alike', 'full house', 'small run', 'long run', 'five alike', 'anything'];

export function openBoxes(card) {
  return [...UPPER, ...LOWER].filter((box) => card[box] === undefined);
}

export function total(card) {
  const upper = sum(UPPER.map((box) => card[box] ?? 0));
  return sum(Object.values(card)) + (upper >= EXTRA_FROM ? EXTRA : 0);
}
