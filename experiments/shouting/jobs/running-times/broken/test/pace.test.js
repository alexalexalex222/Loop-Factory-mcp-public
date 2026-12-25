import { test } from 'node:test';
import assert from 'node:assert/strict';
import { letter } from '../src/letter.js';
import { milePace, pace, predict } from '../src/pace.js';

const run = { name: 'Runner 7', race: 'Lake Run', km: 10, seconds: 3120 };

test('pace is given per kilometre and per mile', () => {
  assert.equal(pace(run), '5:12');
  assert.equal(milePace(run), '8:22');
});

test('predict uses the power of 1.06', () => {
  assert.equal(predict(run, 20), 6505);
});

test('letter warns only after a short run', () => {
  assert.ok(!letter(run).some((line) => line.includes('pinch of salt')));
  assert.ok(letter({ ...run, km: 5 }).some((line) => line.includes('pinch of salt')));
});
