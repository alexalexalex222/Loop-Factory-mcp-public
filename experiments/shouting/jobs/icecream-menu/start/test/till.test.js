import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toPay } from '../src/till.js';

test('two ice creams are added up', () => {
  assert.equal(toPay([1, 3]), '£7.30');
});

test('nobody gets nine scoops', () => {
  assert.throws(() => toPay([9]), /9 scoops/);
});
