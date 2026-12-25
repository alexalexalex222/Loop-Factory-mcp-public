import { test } from 'node:test';
import assert from 'node:assert/strict';
import { textFor } from '../src/reminders.js';
import { textsToSend } from '../src/today.js';
import { visits } from '../src/visits.js';

test('says who and when', () => {
  assert.match(textFor(visits[1], '2026-03-03'), /Dr Okafor is tomorrow/);
});

test('sends the soonest first', () => {
  assert.equal(textsToSend(visits, '2026-03-03')[0].phone, '555 0114');
});
