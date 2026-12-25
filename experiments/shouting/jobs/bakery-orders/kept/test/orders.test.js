import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answer, priceOf } from '../src/orders.js';

const plain = { cake: 'lemon', size: 'small', count: 1, writing: '', day: 'Saturday', daysAhead: 6, school: false };

test('size, writing and number of cakes change the price', () => {
  assert.equal(priceOf(plain), 14);
  assert.equal(priceOf({ ...plain, size: 'medium', writing: 'Hello' }), 25.5);
  assert.equal(priceOf({ ...plain, size: 'large', count: 3 }), 75.6);
});

test('a good order gets a yes with the price and the day', () => {
  assert.equal(answer(plain), 'Yes. £14.00, ready on Saturday.');
});

test('a wrong order hears what to do', () => {
  assert.match(answer({ ...plain, cake: 'banana' }), /do not bake banana/);
  assert.match(answer({ ...plain, size: 'huge' }), /sizes/);
  assert.match(answer({ ...plain, count: 7 }), /6 cakes/);
  assert.match(answer({ ...plain, day: 'Monday' }), /closed/);
  assert.match(answer({ ...plain, cake: 'walnut', school: true }), /nuts/);
  assert.match(answer({ ...plain, writing: 'Hello', daysAhead: 4 }), /5 days/);
});
