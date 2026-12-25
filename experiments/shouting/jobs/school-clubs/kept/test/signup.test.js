import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clubs } from '../src/clubs.js';
import { reminderFor, thanksFor } from '../src/reminder.js';
import { signUp } from '../src/signup.js';

const [chess, football, cooking, drama] = clubs;
const ada = { name: 'Ada Stone', years: 8, clubs: [], owes: 0 };

const cases = [
  ['joined', chess, ada],
  ['waiting', football, ada],
  ['member', chess, { ...ada, name: 'Bo Lund' }],
  ['too-young', cooking, { ...ada, years: 7 }],
  ['too-old', chess, { ...ada, years: 12 }],
  ['clash', chess, { ...ada, clubs: ['Football'] }],
  ['owing', chess, { ...ada, owes: 25 }],
  ['closed', drama, ada]
];

for (const [state, club, child] of cases) {
  test(`signing up: ${state}`, () => {
    const answers = ['en', 'fr', 'es'].map((language) => signUp(club, child, language));
    assert.deepEqual(answers.map((answer) => answer.state), [state, state, state]);
    assert.equal(new Set(answers.map((answer) => answer.text)).size, 3);
  });
}

test('reminds in the right language', () => {
  assert.equal(reminderFor(cooking, 'es'), 'Mañana, miércoles, hay Cooking (Kitchen). Traigan un delantal.');
});

test('says thank you', () => {
  assert.match(thanksFor(chess, 'fr'), /^Merci/);
});
