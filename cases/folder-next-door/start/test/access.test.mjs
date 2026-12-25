import test from 'node:test';
import assert from 'node:assert/strict';
import { canChange, canOpen, giveAccess, listFiles } from '../src/access.mjs';
import { moveFolder } from '../src/move.mjs';

const share = {
  files: ['/plans/bus.txt', '/plans/board/budget.txt', '/music/alto.pdf'],
  access: [{ person: 'tom', folder: '/plans', level: 'read' }, { person: 'ana', folder: '/', level: 'write' }]
};

test('access to a folder is access to what is in it', () => {
  assert.equal(canOpen(share, 'tom', '/plans/board/budget.txt'), true);
  assert.equal(canOpen(share, 'tom', '/music/alto.pdf'), false);
  assert.equal(canChange(share, 'ana', '/music/alto.pdf'), true);
});

test('the nearest folder decides', () => {
  const closed = giveAccess(share, 'tom', '/plans/board/', 'none');
  assert.deepEqual(listFiles(closed, 'tom'), ['/plans/bus.txt']);
});

test('a folder moves with its files and its access', () => {
  const moved = moveFolder(share, '/plans', '/old/plans');
  assert.equal(moved.files[0], '/old/plans/bus.txt');
  assert.equal(canOpen(moved, 'tom', '/old/plans/bus.txt'), true);
});
