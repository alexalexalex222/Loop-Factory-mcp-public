import { test } from 'node:test';
import assert from 'node:assert/strict';
import { degreesText, hourText } from '../src/write.js';

test('writes hours the way we say them', () => {
  assert.equal(hourText(0), 'midnight');
  assert.equal(hourText(9), '9 am');
  assert.equal(hourText(15), '3 pm');
});

test('writes whole degrees', () => {
  assert.equal(degreesText(-3.4), '-3°C');
});
