import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fineFor } from '../src/fines.js';
import { letterFor } from '../src/letters.js';
import { members } from '../src/members.js';

test('works out fines', () => {
  assert.equal(fineFor(members[0].loans[0], '2026-04-10').toFixed(2), '0.60');
  assert.equal(fineFor(members[2].loans[0], '2026-04-30'), 0);
});

test('writes a letter', () => {
  assert.match(letterFor(members[1], '2026-04-10'), /last letter/);
});
