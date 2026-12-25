import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planFor } from '../src/day-plan.js';
import { replyTo } from '../src/replies.js';
import { requests } from '../src/requests.js';

test('answers a gas request at once', () => {
  assert.match(replyTo(requests[3]), /right now/);
});

test('puts gas first in the plan', () => {
  assert.equal(planFor(requests)[0].trade, 'gas engineer');
});
