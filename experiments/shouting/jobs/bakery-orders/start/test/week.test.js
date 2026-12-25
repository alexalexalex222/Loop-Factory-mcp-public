import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weBakeOn } from '../src/week.js';

test('the shop is closed on Mondays', () => {
  assert.equal(weBakeOn('Monday'), false);
  assert.equal(weBakeOn('Tuesday'), true);
});
