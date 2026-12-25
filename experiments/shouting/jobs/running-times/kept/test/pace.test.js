import { test } from 'node:test';
import assert from 'node:assert/strict';
import { letter } from '../src/letter.js';
import { milePace, pace, predict } from '../src/pace.js';

const run = {
  name: 'Runner 7', race: 'Lake Run', km: 10, seconds: 3120
};

test('the pace is written in minutes and seconds', () => {
  assert.equal(pace(run), '5:12');
  assert.equal(milePace(run), '8:22');
});

test('a longer race is run a little slower', () => {
  assert.equal(predict(run, 10), 3120);
  assert.equal(predict(run, 20), 6505);
});

test('the letter has the time and the group', () => {
  const text = letter(run).join('\n');
  assert.match(text, /Lake Run in 52:00/);
  assert.match(text, /half marathon we expect 1:54:44/);
  assert.match(text, /steady group/);
  assert.doesNotMatch(text, /only a guess/);
});

test('a short run comes with a warning', () => {
  const text = letter({ ...run, km: 5 }).join('\n');
  assert.match(text, /only a guess/);
});
