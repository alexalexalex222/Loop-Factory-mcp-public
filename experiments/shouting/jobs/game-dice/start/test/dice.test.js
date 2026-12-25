import { test } from 'node:test';
import assert from 'node:assert/strict';
import { again, first } from '../src/dice.js';

test('the first roll has five dice', () => {
  assert.deepEqual(first(() => 0.5), [4, 4, 4, 4, 4]);
});

test('dice you keep stay the same', () => {
  assert.deepEqual(again([1, 2, 3, 4, 5], [0, 4], () => 0.99), [1, 6, 6, 6, 5]);
});
