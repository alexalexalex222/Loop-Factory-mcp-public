import { test } from 'node:test';
import assert from 'node:assert/strict';
import { board } from '../src/board.js';

test('every line that is not empty is 40 wide', () => {
  const widths = board('winter').filter(Boolean).map((line) => line.length);
  assert.deepEqual([...new Set(widths)], [40]);
});

test('favourites come first with a star', () => {
  const lines = board('summer').filter((line) => line.startsWith('*'));
  assert.deepEqual(lines.map((line) => line.split(' ')[1]), ['chocolate', 'hazelnut', 'mango', 'vanilla']);
  assert.match(board('summer')[6], /^ {2}coffee +beige$/);
});
