import { test } from 'node:test';
import assert from 'node:assert/strict';
import { doseFor, labelFor } from '../src/doses.js';

const dog = { name: 'Biscuit', kind: 'dog', grams: 10_000, years: 6 };

test('pain relief for a dog', () => {
  assert.deepEqual(doseFor(dog, 'pain'), { mg: 40, timesADay: 2, days: 5, warnings: [] });
});

test('a heavy dog gets no more than the most allowed', () => {
  assert.equal(doseFor({ ...dog, grams: 60_000 }, 'pain').mg, 150);
});

test('a cut dose comes with a warning', () => {
  assert.match(doseFor({ ...dog, grams: 60_000 }, 'pain').warnings[0], /150 mg/);
});

test('an old animal gets half', () => {
  assert.equal(doseFor({ ...dog, years: 13 }, 'pain').mg, 20);
});

test('half a dose comes with a warning', () => {
  assert.match(doseFor({ ...dog, years: 13 }, 'pain').warnings[0], /older than 12/);
});

test('rabbits get no pain relief', () => {
  assert.equal(doseFor({ ...dog, kind: 'rabbit' }, 'pain').mg, 0);
});

test('small animals get no worm tablets', () => {
  assert.equal(doseFor({ ...dog, grams: 1_900 }, 'worms').mg, 0);
});

test('the antibiotic takes 10 days from 40 kilos up', () => {
  assert.equal(doseFor({ ...dog, grams: 40_000 }, 'infection').days, 10);
});

test('doses go in steps of half a milligram', () => {
  assert.equal(doseFor({ ...dog, grams: 4_270 }, 'infection').mg, 53.5);
});

test('an unknown medicine is an error', () => {
  assert.throws(() => doseFor(dog, 'tea'), /no medicine called tea/);
});

test('the label says what to give', () => {
  assert.equal(labelFor(dog, 'pain'), 'Biscuit: Pain relief, 40 mg twice a day for 5 days.');
});
