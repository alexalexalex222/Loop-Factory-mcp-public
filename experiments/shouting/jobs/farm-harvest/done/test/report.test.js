import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickings } from '../src/pickings.js';
import { weekReport } from '../src/report.js';

test('a normal week starts with the heaviest crop', () => {
  const [, first] = weekReport(pickings).split('\n');
  assert.equal(first, 'potatoes: 350 kg, 56% of the week, best day Tuesday, £420.00');
});

test('a normal week has fields, pickers and empty days', () => {
  const report = weekReport(pickings);
  assert.match(report, /Long Acre: 350 kg/);
  assert.match(report, /1\. Tomas, 262 kg/);
  assert.match(report, /Friday\nSunday/);
});

test('a poor week warns about each low crop', () => {
  assert.match(weekReport(pickings.slice(0, 1)), /potatoes: 140 kg, last week 380 kg/);
});

test('an empty week gives one sentence', () => {
  assert.equal(weekReport([]), 'Nothing was picked this week.');
});
