import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickings } from '../src/pickings.js';
import { weekReport } from '../src/report.js';

test('a normal week', () => {
  const report = weekReport(pickings);
  assert.match(report, /potatoes: 350 kg, 56%/);
  assert.match(report, /Friday, Sunday/);
});

test('a poor week', () => {
  assert.match(weekReport(pickings.slice(0, 1)), /Warning: beans/);
});

test('an empty week', () => {
  assert.equal(weekReport([]), 'Nothing was picked this week.');
});
