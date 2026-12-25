import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advice, best } from '../src/advice.js';
import { openBoxes, total } from '../src/card.js';
import { score } from '../src/score.js';

const cases = [
  [[1, 1, 3, 4, 6], 'ones', 2],
  [[2, 2, 2, 5, 6], 'three alike', 17],
  [[2, 2, 5, 5, 6], 'three alike', 0],
  [[4, 4, 4, 4, 1], 'four alike', 17],
  [[3, 3, 3, 6, 6], 'full house', 25],
  [[3, 3, 3, 3, 6], 'full house', 0],
  [[1, 2, 3, 4, 4], 'small run', 30],
  [[1, 2, 3, 4, 6], 'long run', 0],
  [[2, 3, 4, 5, 6], 'long run', 40],
  [[5, 5, 5, 5, 5], 'five alike', 50],
  [[1, 2, 2, 5, 6], 'anything', 16]
];

for (const [dice, box, points] of cases) {
  test(`${dice.join(' ')} gives ${points} for ${box}`, () => assert.equal(score(dice, box), points));
}

test('63 points at the top give 35 more', () => {
  const upper = { ones: 3, twos: 6, threes: 9, fours: 12, fives: 15 };
  assert.equal(total({ ...upper, sixes: 18 }), 98);
  assert.equal(total({ ...upper, sixes: 12, anything: 20 }), 77);
});

test('a used box is not open and not the best', () => {
  assert.equal(openBoxes({ ones: 3 })[0], 'twos');
  assert.equal(best([6, 6, 6, 6, 6], {}), 'five alike');
  assert.equal(best([6, 6, 6, 6, 6], { 'five alike': 50 }), 'sixes');
});

test('the advice names the best box and two more', () => {
  const text = advice([2, 3, 4, 5, 6], {});
  assert.match(text, /long run for 40 points/);
  assert.match(text, /small run for 30 points or anything for 20 points/);
});
