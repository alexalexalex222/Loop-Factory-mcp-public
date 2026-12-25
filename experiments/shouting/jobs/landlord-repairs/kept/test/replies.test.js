import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planFor } from '../src/day-plan.js';
import { replyTo } from '../src/replies.js';
import { requests } from '../src/requests.js';

const [heating, leak, pests, gas, warmHeating] = requests;

test('gas is at once', () => {
  assert.match(replyTo(gas), /gas engineer is coming at once/);
});

test('heating is faster in winter and with a baby at home', () => {
  assert.match(replyTo(heating), /within 24 hours/);
  assert.match(replyTo(warmHeating), /within 24 hours/);
  const summer = { ...heating, month: 7 };
  assert.match(replyTo(summer), /within 3 days/);
});

test('the tenant pays for pests after the first year', () => {
  assert.match(replyTo(pests), /the cost of this is yours$/);
  assert.match(replyTo({ ...pests, years: 0 }), /We pay for this$/);
});

test('the plan starts with the most urgent trade', () => {
  const [first, second] = planFor(requests);
  const gasJob = { address: '9 Quarry Road', kind: 'gas', hours: 0 };
  assert.deepEqual(first, { trade: 'gas engineer', jobs: [gasJob] });
  assert.equal(second.trade, 'plumber');
  assert.equal(second.jobs.length, 3);
});

test('closed requests are not in the plan', () => {
  assert.deepEqual(planFor([{ ...leak, open: false }]), []);
});
