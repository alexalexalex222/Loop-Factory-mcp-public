import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pounds } from '../src/money.js';

test('whole pounds get pence too', () => {
  assert.equal(pounds(12), '£12.00');
});

test('pence are rounded', () => {
  assert.equal(pounds(3.456), '£3.46');
});
