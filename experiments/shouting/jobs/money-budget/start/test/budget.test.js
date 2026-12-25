import { test } from 'node:test';
import assert from 'node:assert/strict';
import { limitOf } from '../src/budget.js';

test('the limit comes from the budget', () => {
  assert.equal(limitOf('rent'), 950);
  assert.throws(() => limitOf('boats'), /no boats/);
});
