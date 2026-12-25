const SIDES = 6;
const DICE = 5;

export function again(dice, keep, random = Math.random) {
  return dice.map((face, i) => (keep.includes(i) ? face : one(random)));
}

export function first(random = Math.random) {
  return Array.from({ length: DICE }, () => one(random));
}

function one(random) {
  return Math.floor(random() * SIDES) + 1;
}
