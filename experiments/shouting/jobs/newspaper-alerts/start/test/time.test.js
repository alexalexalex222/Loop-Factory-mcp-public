import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isNight } from '../src/time.js';

test('eleven in the evening is night', () => {
  assert.equal(isNight('23:00'), true);
});

test('seven in the morning is day', () => {
  assert.equal(isNight('07:00'), false);
});
