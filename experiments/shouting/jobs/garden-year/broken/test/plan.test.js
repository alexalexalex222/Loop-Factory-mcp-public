import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planFor, yearTable } from '../src/plan.js';
import { plants } from '../src/plants.js';

test('groups flowers by color', () => {
  assert.match(planFor(7, plants), /pink: Sweet pea/);
});

test('has a row for each plant', () => {
  assert.equal(yearTable(plants).split('\n').length, plants.length);
});
