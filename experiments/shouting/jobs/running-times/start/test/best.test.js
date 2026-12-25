import { test } from 'node:test';
import assert from 'node:assert/strict';
import { best } from '../src/best.js';
import { runs } from '../src/runs.js';

test('the fastest run over a distance is the best', () => {
  assert.equal(best(runs, 10).name, 'Runner 12');
  assert.equal(best(runs, 42), undefined);
});
