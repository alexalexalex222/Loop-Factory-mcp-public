import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lessons, office } from '../src/lessons.js';
import { outbox } from '../src/outbox.js';
import { textFor } from '../src/texts.js';

test('every text mentions the office number', () => {
  for (const lesson of lessons) assert.ok(textFor(lesson).includes(office));
});

test('outbox skips families without texts and puts bills last', () => {
  const messages = outbox(lessons);
  assert.equal(messages.length, 7);
  assert.match(messages.at(-1).text, /not paid/);
});
