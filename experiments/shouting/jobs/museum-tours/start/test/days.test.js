import { test } from 'node:test';
import assert from 'node:assert/strict';
import { daysBetween, weekDay } from '../src/days.js';

test('counts days and knows the day of the week', () => {
  assert.equal(daysBetween('2026-05-01', '2026-05-12'), 11);
  assert.equal(weekDay('2026-05-12'), 'Tuesday');
});
