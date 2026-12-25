import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fineFor } from '../src/fines.js';
import { letterFor } from '../src/letters.js';
import { members } from '../src/members.js';

const book = { title: 'The Salt Road', kind: 'book', price: 14.5, due: '2026-04-01', reader: 'adult' };

test('closed days and the first 3 days are free', () => {
  assert.equal(fineFor(book, '2026-04-07'), 0);
  assert.equal(fineFor(book, '2026-04-10'), 0.6);
});

test('children pay half and seniors nothing', () => {
  assert.equal(fineFor({ ...book, reader: 'child' }, '2026-04-10'), 0.3);
  assert.equal(fineFor({ ...book, reader: 'senior' }, '2026-04-10'), 0);
});

test('a fine has two limits', () => {
  assert.equal(fineFor({ ...book, kind: 'film' }, '2026-05-20'), 8);
  assert.equal(fineFor({ ...book, kind: 'film', price: 6 }, '2026-05-20'), 6);
});

test('a lost item costs its price and our work, for everyone', () => {
  assert.equal(fineFor({ ...book, reader: 'senior' }, '2026-07-01'), 19.5);
});

test('letters get stricter', () => {
  assert.match(letterFor(members[0], '2026-04-10'), /forgot something[\s\S]*Total: 0\.60/);
  assert.match(letterFor(members[1], '2026-04-10'), /third and last/);
  assert.equal(letterFor(members[0], '2026-03-01'), '');
});
