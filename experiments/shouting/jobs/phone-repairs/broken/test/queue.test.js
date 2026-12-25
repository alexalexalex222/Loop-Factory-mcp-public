import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answer } from '../src/answer.js';
import { queue } from '../src/queue.js';
import { readyOn } from '../src/ready.js';
import { tickets } from '../src/tickets.js';

const ticket = { code: 'A', fault: 'water', since: '2026-03-02', urgent: false, inStock: true, state: 'waiting' };
const codes = (list) => queue(list).map((one) => one.code);

test('puts urgent tickets first and unknown faults at the end', () => {
  assert.deepEqual(codes(tickets), ['T32', 'T31', 'T33', 'T35']);
});

test('returns an empty list when there are no tickets', () => {
  assert.deepEqual(queue([]), []);
});

test('keeps the order of two tickets from the same day', () => {
  assert.deepEqual(codes([ticket, { ...ticket, code: 'B' }]), ['A', 'B']);
});

test('is ready today when it fits in 6 hours', () => {
  assert.equal(readyOn(ticket, [ticket], '2026-03-04'), '2026-03-04');
});

test('moves to Monday when the repair runs into the weekend', () => {
  const second = { ...ticket, code: 'B', since: '2026-03-03' };
  assert.equal(readyOn(second, [ticket, second], '2026-03-06'), '2026-03-09');
});

test('adds 3 working days when the part is not in stock', () => {
  const late = { ...ticket, inStock: false };
  assert.equal(readyOn(late, [late], '2026-03-04'), '2026-03-09');
});

test('gives a different answer for each state of the ticket', () => {
  const states = ['waiting', 'working', 'ready', 'collected'];
  const texts = states.map((state) => answer({ ...ticket, state }, [ticket], '2026-03-04'));
  assert.equal(new Set(texts).size, 4);
  assert.match(texts[0], /Wednesday 4 March/);
  assert.match(answer({ ...ticket, fault: 'smoke' }, [ticket], '2026-03-04'), /do not know/);
});
