import test from 'node:test';
import assert from 'node:assert/strict';
import { createTable } from '../src/table.mjs';

test('turns go round and count the rounds', () => {
  const table = createTable(['Ana', 'Bo', 'Cy']);
  assert.equal(table.current(), 'Ana');
  assert.deepEqual([table.next(), table.next(), table.round()], ['Bo', 'Cy', 1]);
  assert.deepEqual([table.next(), table.round()], ['Ana', 2]);
});

test('skip and reverse', () => {
  const table = createTable(['Ana', 'Bo', 'Cy', 'Di']);
  assert.equal(table.skip(), 'Cy');
  table.reverse();
  assert.equal(table.next(), 'Bo');
});

test('the last player can leave on their own turn', () => {
  const table = createTable(['Ana', 'Bo', 'Cy']);
  table.next();
  table.next();
  table.leave('Cy');
  assert.equal(table.current(), 'Ana');
});

test('the board keeps the points of players who left', () => {
  const table = createTable(['Ana', 'Bo', 'Cy']);
  table.score('Bo', 5);
  table.leave('Bo');
  assert.deepEqual(table.scores()[0], { name: 'Bo', total: 5 });
});
