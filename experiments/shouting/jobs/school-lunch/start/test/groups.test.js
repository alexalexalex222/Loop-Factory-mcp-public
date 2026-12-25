import { test } from 'node:test';
import assert from 'node:assert/strict';
import { teacherOf } from '../src/groups.js';

test('finds the teacher of a group', () => {
  assert.equal(teacherOf('3B'), 'Castell');
  assert.throws(() => teacherOf('9Z'), /no teacher for group 9Z/);
});
