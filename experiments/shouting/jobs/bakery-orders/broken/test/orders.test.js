import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answer, priceOf } from '../src/orders.js';

const order = { cake: 'lemon', size: 'small', count: 1, writing: '', day: 'Saturday', daysAhead: 6, school: false };

test('priceOf adds up size, writing and the discount', () => {
  assert.equal(priceOf(order), 14);
  assert.equal(priceOf({ ...order, size: 'large', count: 3 }), 75.6);
});

test('answer says yes or explains the problem', () => {
  assert.match(answer(order), /£14\.00/);
  assert.match(answer({ ...order, count: 7 }), /at most 6/);
  assert.match(answer({ ...order, day: 'Monday' }), /closed/);
});
