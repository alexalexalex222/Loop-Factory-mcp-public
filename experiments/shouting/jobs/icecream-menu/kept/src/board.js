import { menu } from './menu.js';
import { pounds, prices } from './prices.js';

const WIDTH = 40;

export function board(season) {
  const flavours = menu(season).sort((one, other) => other.favourite - one.favourite || one.name.localeCompare(other.name));
  return [
    centred(`Ice cream for the ${season}`),
    '',
    ...flavours.map(line),
    '',
    ...prices.map(({ scoops, pence }) => centred(`${scoops} for ${pounds(pence)}`))
  ];
}

function line({ name, colour, favourite }) {
  const start = `${favourite ? '*' : ' '} ${name}`;
  return start + colour.padStart(WIDTH - start.length);
}

function centred(text) {
  const left = Math.floor((WIDTH - text.length) / 2);
  return (' '.repeat(left) + text).padEnd(WIDTH);
}
