import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, daysBetween, isOpen } from '../src/days.js';

test('we are closed on Sundays and holidays', () => {
  assert.equal(isOpen('2026-04-04'), true);
  assert.equal(isOpen('2026-04-05'), false);
  assert.equal(isOpen('2026-04-06'), false);
});

test('counts and adds days', () => {
  assert.equal(daysBetween('2026-04-01', '2026-04-10'), 9);
  assert.equal(addDays('2026-04-30', 1), '2026-05-01');
});
