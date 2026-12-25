import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monthName } from '../src/months.js';

test('January is month 1', () => {
  assert.equal(monthName(1), 'January');
  assert.equal(monthName(12), 'December');
});
