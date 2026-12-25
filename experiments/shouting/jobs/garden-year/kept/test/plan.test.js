import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planFor, yearTable } from '../src/plan.js';
import { plants } from '../src/plants.js';

test('sowing is in order of name', () => {
  assert.match(planFor(4, plants), /SOW\nLeek\nMarigold\nSea holly\nSweet pea/);
});

test('flowers are in groups by colour, grey last', () => {
  const page = planFor(7, plants);
  assert.ok(page.indexOf('grey: ') > page.indexOf('yellow: '));
  assert.match(page, /grey: Lamb's ear, Sea holly/);
});

test('water is added up for each bed', () => {
  assert.match(planFor(1, plants), /North bed: 230 litres/);
});

test('an empty part says something friendly', () => {
  assert.match(planFor(1, plants), /SOW\nNothing to sow/);
});

test('the table has a letter for each month', () => {
  const [first] = yearTable(plants).split('\n');
  assert.equal(first, 'Broad bean  . S S P F H H . . . . .');
});
