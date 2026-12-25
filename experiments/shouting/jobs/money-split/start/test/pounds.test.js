import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pounds } from '../src/pounds.js';

test('pence are written as pounds', () => {
  assert.equal(pounds(9635), '£96.35');
});

test('the sign goes in front of the pound', () => {
  assert.equal(pounds(-50), '-£0.50');
});
