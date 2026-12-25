import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clubNamed } from '../src/clubs.js';

test('a club is found by its name', () => {
  assert.equal(clubNamed('Harbour').ground, 'The Slipway');
  assert.equal(clubNamed('Nowhere'), undefined);
});
