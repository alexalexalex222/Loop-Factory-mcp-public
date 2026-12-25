import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calmDay, day, wildDay } from '../src/readings.js';
import { summaryFor } from '../src/summary.js';
import { warningsFor } from '../src/warnings.js';

const icyDay = day({ degrees: [-2, -9, -1, 2, 1, -1], gust: [5, 5, 5, 5, 5, 5], rain: [0, 0, 1, 1, 0, 0] });

test('a calm day has no warnings', () => {
  assert.deepEqual(warningsFor(calmDay), []);
  assert.equal(summaryFor(calmDay), 'Between 11°C and 18°C, 14°C on average.\nThe strongest gust was 20 km/h.\n4 mm of rain, most of it at noon.');
});

test('a stormy day has the worst first', () => {
  const [first, second] = warningsFor(wildDay);
  assert.equal(first.level, 'red');
  assert.match(first.text, /from 8 am, gusts up to 104/);
  assert.equal(second.level, 'yellow');
  assert.match(second.text, /60 mm/);
});

test('an icy day warns about frost and ice', () => {
  const warnings = warningsFor(icyDay);
  assert.deepEqual(warnings.map((one) => one.level), ['orange', 'orange']);
  assert.match(warnings[1].text, /Ice on the roads from 8 am, for 4 hours/);
});
