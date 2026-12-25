import { test } from 'node:test';
import assert from 'node:assert/strict';
import { daysBetween, spokenDay, spokenTime } from '../src/days.js';

test('counts the days between two days', () => {
  assert.equal(daysBetween('2026-02-27', '2026-03-02'), 3);
});

test('writes days and times the way we say them', () => {
  assert.equal(spokenDay('2026-03-10'), 'Tuesday 10 March');
  assert.equal(spokenTime('09:30'), '9.30 am');
  assert.equal(spokenTime('14:05'), '2.05 pm');
});
