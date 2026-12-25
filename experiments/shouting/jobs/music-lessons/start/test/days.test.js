import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clock, weekday } from '../src/days.js';

test('days and times are written the way we say them', () => {
  assert.equal(weekday('2026-03-11'), 'Wednesday');
  assert.equal(clock('16:30'), '4.30');
});
