import { test } from 'node:test';
import assert from 'node:assert/strict';
import { month } from '../src/month.js';
import { payments } from '../src/payments.js';
import { warnings } from '../src/warnings.js';

test('month gives the rows with the biggest share first', () => {
  assert.deepEqual(month(payments)[0], { name: 'cinema', limit: 80, spent: 88.5, left: -8.5, share: 111 });
});

test('warnings are sorted by level', () => {
  const levels = warnings(payments, 14).map((warning) => warning.level);
  assert.deepEqual(levels, ['red', 'red', 'orange', 'yellow']);
});
