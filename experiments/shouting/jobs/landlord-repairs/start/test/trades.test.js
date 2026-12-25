import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tradeFor } from '../src/trades.js';

test('says who does which repair', () => {
  assert.equal(tradeFor('leak'), 'plumber');
  assert.equal(tradeFor('squeaky door'), 'caretaker');
});
