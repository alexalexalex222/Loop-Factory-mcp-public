import { test } from 'node:test';
import assert from 'node:assert/strict';
import { billFor } from '../src/bill.js';
import { kitchenList } from '../src/kitchen.js';
import { readOrder } from '../src/orders.js';

test('reads a good order', () => {
  const order = readOrder('2026-05-12; Ada Stone; 3B; pasta; no cheese', '2026-05-11');

  assert.equal(order.child, 'Ada Stone');
  assert.deepEqual(order.problems, []);
});

test('makes a list and a bill', () => {
  const orders = [readOrder('2026-05-12; Ada Stone; 3B; pasta; no cheese', '2026-05-11')];

  assert.match(kitchenList(orders), /Tomato pasta: 1/);
  assert.match(billFor('Ada Stone', orders), /3\.20/);
});
