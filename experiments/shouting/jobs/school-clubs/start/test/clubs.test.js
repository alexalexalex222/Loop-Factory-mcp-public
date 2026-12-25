import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clubList, clubs } from '../src/clubs.js';

test('lists clubs in French', () => {
  assert.match(clubList(clubs, 'fr'), /Chess: lundi, gratuit, 1 places libres/);
});

test('lists clubs in English', () => {
  assert.match(clubList(clubs, 'en'), /Cooking: Wednesday, 30 a term, 3 places left/);
});
