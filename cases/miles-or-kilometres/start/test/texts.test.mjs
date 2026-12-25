import test from 'node:test';
import assert from 'node:assert/strict';
import { runLine, splits } from '../src/run.mjs';
import { weekLine } from '../src/week.mjs';
import { spoken } from '../src/voice.mjs';
import { goalBox, typeGoal } from '../src/settings-page.mjs';

const run = { metres: 2500, seconds: 780, climb: 83.6, points: [[0, 0], [1000, 300], [2000, 620], [2500, 780]] };

test('a run in one line', () => {
  assert.equal(runLine(run, {}), '2.50 km at 5:12 /km, 84 m up');
  assert.equal(runLine(run, { showClimb: false }), '2.50 km at 5:12 /km');
});

test('splits', () => {
  assert.deepEqual(splits(run, {}), [
    { upTo: '1.00 km', pace: '5:00 /km' },
    { upTo: '2.00 km', pace: '5:20 /km' },
    { upTo: '2.50 km', pace: '5:20 /km' }
  ]);
});

test('the week and the voice', () => {
  assert.equal(weekLine([run, run], { weekGoal: 20000 }), '5.00 km this week, 15.00 km to go');
  assert.equal(spoken({ ...run, metres: 1000, seconds: 300 }, { name: 'Kim' }), 'Well done, Kim. You ran 1 kilometre in 5 minutes.');
});

test('the box for the goal', () => {
  const settings = typeGoal({ name: 'Kim' }, '22,5');
  assert.deepEqual(settings, { name: 'Kim', weekGoal: 22500 });
  assert.equal(goalBox(settings), '22.5');
  assert.equal(goalBox(typeGoal(settings, '')), '');
});
