import { test } from 'node:test';
import assert from 'node:assert/strict';
import { safe } from '../src/allergies.js';
import { menu } from '../src/menu.js';

test('each season has its own flavours', () => {
  const names = (season) => menu(season).map((one) => one.name);
  assert.equal(names('summer').length, 10);
  assert.equal(names('winter').length, 9);
  assert.ok(names('summer').includes('melon'));
  assert.ok(!names('winter').includes('melon'));
});

test('people who cannot have milk get fruit', () => {
  assert.deepEqual(safe('summer', ['milk']), ['lemon', 'mango', 'raspberry', 'melon']);
  assert.deepEqual(safe('winter', ['milk', 'nuts']), ['lemon']);
});
