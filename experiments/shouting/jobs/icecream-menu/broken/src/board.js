import { menu } from './menu.js';
import { pounds, prices } from './prices.js';

const WIDTH = 40;

export function board(season) {
  const flavors = menu(season).sort((one, other) => other.favorite - one.favorite || one.name.localeCompare(other.name));
  return [
    center(`Ice cream for the ${season}`),
    '',
    ...flavors.map(line),
    '',
    ...prices.map(({ scoops, pence }) => center(`${scoops} for ${pounds(pence)}`))
  ];
}

function line({ name, color, favorite }) {
  const start = `${favorite ? '*' : ' '} ${name}`;
  return start + color.padStart(WIDTH - start.length);
}

function center(text) {
  const left = Math.floor((WIDTH - text.length) / 2);
  return (' '.repeat(left) + text).padEnd(WIDTH);
}
