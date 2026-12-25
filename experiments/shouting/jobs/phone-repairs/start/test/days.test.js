import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isOpen, spoken } from '../src/days.js';
import { hoursFor } from '../src/faults.js';

test('dates are written in words', () => {
  assert.equal(spoken('2026-03-09'), 'Monday 9 March');
});

test('we are closed on Sunday', () => {
  assert.equal(isOpen('2026-03-08'), false);
  assert.equal(isOpen('2026-03-09'), true);
});

test('an unknown fault has no hours', () => {
  assert.equal(hoursFor('smoke'), undefined);
});
