import { test } from 'node:test';
import assert from 'node:assert/strict';
import { balances } from '../src/balances.js';
import { settle } from '../src/settle.js';
import { summary } from '../src/summary.js';
import { trip } from '../src/trip.js';

const people = [{ name: 'Ada', child: false }, { name: 'Bo', child: false }, { name: 'Dino', child: true }];
const even = { people, costs: [{ what: 'tea', pence: 400, paidBy: 'Ada', for: ['Ada'] }] };

test('a child pays half', () => {
  const lunch = { people, costs: [{ what: 'lunch', pence: 5000, paidBy: 'Ada' }] };
  assert.deepEqual(balances(lunch), { Ada: 3000, Bo: -2000, Dino: -1000 });
});

test('pence that do not divide are for the one who paid', () => {
  const taxi = { people, costs: [{ what: 'taxi', pence: 1001, paidBy: 'Bo', for: ['Ada', 'Bo'] }] };
  assert.deepEqual(balances(taxi), { Ada: -500, Bo: 500, Dino: 0 });
});

test('all balances together are nothing', () => {
  assert.equal(Object.values(balances(trip)).reduce((sum, pence) => sum + pence, 0), 0);
});

test('two people pay the one who paid most', () => {
  assert.deepEqual(settle(trip).map(({ from, to }) => `${from} to ${to}`), ['Cleo to Ada', 'Dino to Ada', 'Bo to Ada']);
});

test('nobody pays when nobody owes anything', () => {
  assert.deepEqual(settle(even), []);
});

test('the summary ends with the payments', () => {
  assert.equal(summary(even).at(-1), 'Nobody owes anything.');
});

test('the summary starts with the total', () => {
  assert.equal(summary(trip)[0], 'The trip cost £579.85.');
});

test('somebody who paid nothing is in the summary', () => {
  assert.ok(summary(trip).some((line) => line.startsWith('Cleo paid £0.00.')));
});
