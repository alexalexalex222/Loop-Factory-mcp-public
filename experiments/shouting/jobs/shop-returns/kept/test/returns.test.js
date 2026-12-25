import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decide } from '../src/returns.js';

const coat = {
  kind: 'clothes', price: 60, lowest: 42, daysAgo: 12,
  receipt: true, sale: false, faulty: false, repaired: false, opened: false, damaged: false
};

const cases = [
  ['a coat with a receipt', {}, 'refund', 60, /full £60\.00/],
  ['a coat on the last day', { daysAgo: 30 }, 'refund', 60, /full/],
  ['a coat a day too late', { daysAgo: 31 }, 'no', 0, /30 days/],
  ['a coat without a receipt', { receipt: false }, 'credit', 42, /£42\.00/],
  ['a coat from the sale', { sale: true }, 'exchange', 0, /sale/],
  ['a faulty coat', { faulty: true, daysAgo: 100 }, 'repair', 0, /repair/],
  ['a coat that broke again', { faulty: true, repaired: true, daysAgo: 100 }, 'refund', 60, /full/],
  ['opened tea', { kind: 'food', opened: true }, 'no', 0, /opened/],
  ['a coat the customer tore', { damaged: true }, 'credit', 30, /half/]
];

for (const [name, change, outcome, refund, text] of cases) {
  const result = decide({ ...coat, ...change });
  test(`${name} has the outcome ${outcome}`, () => assert.equal(result.outcome, outcome));
  test(`${name} gives back ${refund}`, () => assert.equal(result.refund, refund));
  test(`${name} is explained`, () => assert.match(result.text, text));
}
