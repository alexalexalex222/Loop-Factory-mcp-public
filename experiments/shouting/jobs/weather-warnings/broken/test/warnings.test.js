import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calmDay, wildDay } from '../src/readings.js';
import { summaryFor } from '../src/summary.js';
import { warningsFor } from '../src/warnings.js';

test('a calm day has no warnings', () => {
  assert.deepEqual(warningsFor(calmDay), []);
});

test('a stormy day is red', () => {
  assert.equal(warningsFor(wildDay)[0].level, 'red');
  assert.match(summaryFor(wildDay), /104 km/);
});
