import { test } from 'node:test';
import assert from 'node:assert/strict';
import { doseFor, labelFor } from '../src/doses.js';

const dog = { name: 'Biscuit', kind: 'dog', grams: 10_000, years: 6 };

test('gives pain relief for a dog', () => {
  const dose = doseFor(dog, 'pain');
  assert.equal(dose.mg, 40);
  assert.equal(dose.timesADay, 2);
  assert.equal(dose.days, 5);
  assert.deepEqual(dose.warnings, []);
});

test('cuts a dose that is too high', () => {
  const dose = doseFor({ ...dog, grams: 60_000 }, 'pain');
  assert.equal(dose.mg, 150);
  assert.equal(dose.warnings.length, 1);
});

test('writes a label', () => {
  assert.match(labelFor(dog, 'pain'), /40 mg/);
});
