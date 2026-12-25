import { openBoxes } from './card.js';
import { score } from './score.js';

const OTHERS = 2;

export function advice(dice, card) {
  const [top, ...rest] = ranked(dice, card);
  if (!top) return 'Your card is full. The game is over.';
  const others = rest.filter((one) => one.points > 0).slice(0, OTHERS).map(inWords);
  const more = others.length ? ` You could also take ${others.join(' or ')}.` : '';
  return `You have ${dice.join(', ')}. The best box is ${inWords(top)}.${more}`;
}

export function best(dice, card) {
  return ranked(dice, card)[0]?.box;
}

function inWords({ box, points }) {
  return `${box} for ${points} points`;
}

function ranked(dice, card) {
  return openBoxes(card)
    .map((box) => ({ box, points: score(dice, box) }))
    .sort((one, other) => other.points - one.points);
}
