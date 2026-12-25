import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clubs } from '../src/clubs.js';
import { reminderFor, thanksFor } from '../src/reminder.js';
import { signUp } from '../src/signup.js';

const [chess, football] = clubs;
const ada = { name: 'Ada Stone', years: 8, clubs: [], owes: 0 };

test('a child can join a club that still has places left', () => {
  assert.equal(signUp(chess, ada, 'en').state, 'joined');
});

test('a child goes on the waiting list when the club is full', () => {
  assert.equal(signUp(football, ada, 'en').state, 'waiting');
});

test('the reminder says what to bring', () => {
  assert.match(reminderFor(chess, 'en'), /a bottle of water/);
});

test('thanks the parents', () => {
  assert.match(thanksFor(chess, 'en'), /Thank you/);
});
