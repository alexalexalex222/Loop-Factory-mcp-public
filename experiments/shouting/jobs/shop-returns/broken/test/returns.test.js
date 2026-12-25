import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decide } from '../src/returns.js';

const item = {
  kind: 'clothes', price: 60, lowest: 42, daysAgo: 12,
  receipt: true, sale: false, faulty: false, repaired: false, opened: false, damaged: false
};

test('gives a full refund with a receipt within 30 days', () => {
  const result = decide(item);
  assert.equal(result.outcome, 'refund');
  assert.equal(result.refund, 60);
  assert.match(result.text, /£60\.00/);
});

test('gives credit without a receipt', () => {
  const result = decide({ ...item, receipt: false });
  assert.equal(result.outcome, 'credit');
  assert.equal(result.refund, 42);
});

test('refuses opened food', () => {
  const result = decide({ ...item, kind: 'food', opened: true });
  assert.equal(result.outcome, 'no');
  assert.match(result.text, /opened/);
});

test('exchanges sale items', () => {
  assert.equal(decide({ ...item, sale: true }).outcome, 'exchange');
});
