import { test } from 'node:test';
import assert from 'node:assert/strict';
import { money, shortDay } from '../src/money.js';

test('writes amounts', () => {
  assert.equal(money(850), '£850.00');
  assert.equal(money(-12.5), '-£12.50');
});

test('writes days', () => {
  assert.equal(shortDay('2026-05-01'), '1/5/2026');
});
