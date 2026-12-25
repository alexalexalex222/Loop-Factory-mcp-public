import { openBoxes } from './card.js';
import { score } from './score.js';

export function best(dice, card) {
  return rank(dice, card)[0]?.box;
}

export function advice(dice, card) {
  const ranked = rank(dice, card);
  if (ranked.length === 0) return 'Your card is full.';
  const others = ranked.slice(1, 3).filter((entry) => entry.points > 0);
  let text = `You rolled ${dice.join(', ')}. Take ${ranked[0].box} for ${ranked[0].points} points.`;
  if (others.length > 0) {
    text += ` You could also take ${others.map((entry) => `${entry.box} for ${entry.points} points`).join(' or ')}.`;
  }
  return text;
}

function rank(dice, card) {
  return openBoxes(card)
    .map((box) => ({ box, points: score(dice, box) }))
    .sort((a, b) => b.points - a.points);
}
