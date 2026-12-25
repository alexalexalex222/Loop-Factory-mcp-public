import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jobs } from '../src/jobs.js';
import { fitsInADay } from '../src/stand.js';

test('two small jobs fit on one stand', () => {
  assert.equal(fitsInADay(jobs, 1), true);
  assert.equal(fitsInADay([...jobs, { hours: 6 }], 1), false);
});
