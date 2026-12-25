const FACES = ['ones', 'twos', 'threes', 'fours', 'fives', 'sixes'];

export function score(dice, box) {
  const counts = countFaces(dice);
  const sum = dice.reduce((total, face) => total + face, 0);
  if (FACES.includes(box)) {
    const face = FACES.indexOf(box) + 1;
    return counts[face] * face;
  }
  switch (box) {
    case 'three alike':
      return Math.max(...counts) >= 3 ? sum : 0;
    case 'four alike':
      return Math.max(...counts) >= 4 ? sum : 0;
    case 'full house':
      return counts.includes(3) && counts.includes(2) ? 25 : 0;
    case 'small run':
      return longestRun(counts) >= 4 ? 30 : 0;
    case 'long run':
      return longestRun(counts) >= 5 ? 40 : 0;
    case 'five alike':
      return counts.includes(5) ? 50 : 0;
    case 'anything':
      return sum;
    default:
      return 0;
  }
}

function countFaces(dice) {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const face of dice) counts[face] += 1;
  return counts;
}

function longestRun(counts) {
  let longest = 0;
  let current = 0;
  for (const count of counts) {
    current = count > 0 ? current + 1 : 0;
    longest = Math.max(longest, current);
  }
  return longest;
}
