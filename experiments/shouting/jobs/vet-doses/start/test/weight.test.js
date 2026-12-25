import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kilos } from '../src/weight.js';

test('turns grams into kilos', () => {
  assert.equal(kilos(24_500), 24.5);
});
