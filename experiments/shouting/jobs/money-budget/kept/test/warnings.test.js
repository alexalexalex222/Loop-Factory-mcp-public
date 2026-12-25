import { test } from 'node:test';
import assert from 'node:assert/strict';
import { month } from '../src/month.js';
import { payments } from '../src/payments.js';
import { warnings } from '../src/warnings.js';

const levels = (list) => list.map((one) => `${one.level} ${one.category}`);

test('the fullest category is on top', () => {
  const [top] = month(payments);
  assert.deepEqual(top, { left: -8.5, limit: 80, name: 'cinema', share: 111, spent: 88.5 });
});

test('reds come first and yellows last', () => {
  assert.deepEqual(levels(warnings(payments, 14)), ['red cinema', 'red internet', 'orange food', 'yellow gifts']);
});

test('late in the month a nearly empty category is fine', () => {
  assert.ok(!levels(warnings(payments, 21)).includes('orange food'));
});

test('a message says what is wrong and what to do', () => {
  const [cinema, internet] = warnings(payments, 14);
  assert.equal(cinema.message, 'cinema is £8.50 over. Stop spending there.');
  assert.equal(internet.message, 'internet is late. Pay £35.00 today.');
});
