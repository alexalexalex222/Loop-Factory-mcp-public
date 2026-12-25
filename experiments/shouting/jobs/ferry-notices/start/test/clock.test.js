import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spoken } from '../src/clock.js';

test('times are written the way we say them', () => {
  assert.equal(spoken('07:05'), '7.05 am');
  assert.equal(spoken('12:00'), '12.00 pm');
});
