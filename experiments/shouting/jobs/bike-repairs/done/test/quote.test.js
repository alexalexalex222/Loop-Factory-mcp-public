import { test } from 'node:test';
import assert from 'node:assert/strict';
import { explain } from '../src/explain.js';
import { jobs } from '../src/jobs.js';
import { quote } from '../src/quote.js';

const [small, big] = jobs;

test('a small job pays half an hour and members pay less', () => {
  assert.deepEqual(quote(small), { labour: 18, parts: 11.2, extras: 0, total: 26.28 });
});

test('an electric bike on the same day costs more', () => {
  assert.deepEqual(quote(big), { labour: 100.8, parts: 325.2, extras: 11, total: 437 });
});

test('fetching a bike from close by costs 5', () => {
  assert.equal(quote({ ...small, fetchKm: 3 }).extras, 5);
});

test('the customer sees every part and every change', () => {
  const text = explain(big).join('\n');
  for (const word of ['battery', 'chain', 'electric', 'same day', 'Fetching', '£437.00']) {
    assert.ok(text.includes(word), word);
  }
  assert.doesNotMatch(text, /members/);
});
