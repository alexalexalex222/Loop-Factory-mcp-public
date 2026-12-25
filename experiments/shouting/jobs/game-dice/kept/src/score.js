export const FACES = { ones: 1, twos: 2, threes: 3, fours: 4, fives: 5, sixes: 6 };
const ALIKE = { 'three alike': 3, 'four alike': 4 };
const RUNS = { 'small run': 4, 'long run': 5 };
const FULL_HOUSE = [2, 3];
const ALL_DICE = 5;
const POINTS = { 'full house': 25, 'small run': 30, 'long run': 40, 'five alike': 50 };

function counts(dice) {
  return Object.values(FACES).map((face) => dice.filter((one) => one === face).length);
}

function fits(dice, box) {
  const most = Math.max(...counts(dice));
  if (box in ALIKE) return most >= ALIKE[box];
  if (box in RUNS) return longestRun(dice) >= RUNS[box];
  if (box === 'five alike') return most === ALL_DICE;
  if (box === 'full house') return FULL_HOUSE.every((many) => counts(dice).includes(many));
  return true;
}

function longestRun(dice) {
  let longest = 0;
  let run = 0;
  for (const count of counts(dice)) {
    run = count ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  return longest;
}

export function score(dice, box) {
  if (!fits(dice, box)) return 0;
  if (box in FACES) return sum(dice.filter((face) => face === FACES[box]));
  return POINTS[box] ?? sum(dice);
}

export function sum(numbers) {
  return numbers.reduce((all, one) => all + one, 0);
}
