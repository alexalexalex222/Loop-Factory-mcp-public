import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nightsBetween, overlap } from '../src/nights.js';

test('a stay that starts on the day another ends does not overlap', () => {
  const first = { from: '2026-05-04', to: '2026-05-07' };
  assert.equal(overlap(first, { from: '2026-05-07', to: '2026-05-08' }), false);
  assert.equal(overlap(first, { from: '2026-05-06', to: '2026-05-08' }), true);
});

test('nights are counted across the end of a month', () => {
  assert.equal(nightsBetween('2026-05-30', '2026-06-02'), 3);
});
