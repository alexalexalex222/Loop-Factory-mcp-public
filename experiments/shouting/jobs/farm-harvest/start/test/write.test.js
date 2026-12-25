import { test } from 'node:test';
import assert from 'node:assert/strict';
import { money, weight } from '../src/write.js';

test('writes weights and money', () => {
  assert.equal(weight(1240), '1,240 kg');
  assert.equal(money(12.5), '£12.50');
});
