import { test } from 'node:test';
import assert from 'node:assert/strict';
import { balances } from '../src/balances.js';
import { settle } from '../src/settle.js';
import { summary } from '../src/summary.js';
import { trip } from '../src/trip.js';

test('balances add up to zero and Ada gets money back', () => {
  const result = balances(trip);
  assert.equal(Object.values(result).reduce((sum, pence) => sum + pence, 0), 0);
  assert.ok(result.Ada > 0);
  assert.ok(result.Cleo < 0);
});

test('settle clears every debt', () => {
  const payments = settle(trip);
  assert.equal(payments.length, 3);
  assert.ok(payments.every((payment) => payment.to === 'Ada'));
});

test('summary has the total and the payments', () => {
  const lines = summary(trip);
  assert.match(lines[0], /£579\.85/);
  assert.match(lines.at(-1), /pays Ada/);
});
