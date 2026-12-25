import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lessons, office } from '../src/lessons.js';
import { outbox } from '../src/outbox.js';
import { textFor } from '../src/texts.js';

test('every text is short and has our number', () => {
  for (const text of lessons.map(textFor)) {
    assert.ok(text.length <= 80, text);
    assert.ok(text.includes(office), text);
  }
});

test('a normal reminder says when and where', () => {
  assert.equal(textFor(lessons[0]), 'Noor, piano: come on Wednesday at 4.30, room 1. 555 0118');
});

test('the texts go by day and time and bills are last', () => {
  const names = outbox(lessons).map(({ text }) => text.match(/^\w+/)[0]);
  assert.deepEqual(names, ['Oscar', 'Ben', 'Matilda', 'Noor', 'Ines', 'Ada', 'Tom']);
});
