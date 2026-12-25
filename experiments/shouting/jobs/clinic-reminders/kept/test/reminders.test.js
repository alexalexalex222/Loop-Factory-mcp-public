import { test } from 'node:test';
import assert from 'node:assert/strict';
import { textFor } from '../src/reminders.js';
import { textsToSend } from '../src/today.js';
import { visits } from '../src/visits.js';

test('every kind of visit has its own text', () => {
  const texts = visits.map((visit) => textFor(visit, '2026-03-03'));
  assert.equal(new Set(texts).size, visits.length);
});

test('a text says who, when and what to do', () => {
  assert.equal(
    textFor(visits[2], '2026-03-03'),
    'Blood test with Nurse Lund in 7 days, Tuesday 10 March, 8.15 am. Eat nothing for 8 hours before.'
  );
});

test('texts go out for today, tomorrow and in 7 days, the soonest first', () => {
  const later = { ...visits[0], day: '2026-03-06' };
  const phones = textsToSend([later, ...visits], '2026-03-03').map((one) => one.phone);
  assert.deepEqual(phones, ['555 0114', '555 0117', '555 0112', '555 0115', '555 0113', '555 0111', '555 0116']);
});
