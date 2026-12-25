const UPPER = ['ones', 'twos', 'threes', 'fours', 'fives', 'sixes'];
const BOXES = [...UPPER, 'three alike', 'four alike', 'full house', 'small run', 'long run', 'five alike', 'anything'];
const BONUS = 35;
const BONUS_FROM = 63;

export function total(card) {
  const sum = Object.values(card).reduce((all, points) => all + points, 0);
  const upper = UPPER.reduce((all, box) => all + (card[box] ?? 0), 0);
  return upper >= BONUS_FROM ? sum + BONUS : sum;
}

export function openBoxes(card) {
  return BOXES.filter((box) => !(box in card));
}
