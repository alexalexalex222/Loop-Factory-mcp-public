import { test } from 'node:test';
import assert from 'node:assert/strict';
import { journeys } from '../src/journeys.js';
import { refundFor } from '../src/refunds.js';
import { report } from '../src/report.js';

const usual = { ticket: 'B1', line: 'Coast', price: 20, late: 0, cancelled: false, travelled: true };

test('the refund grows with the delay', () => {
  const amounts = [14, 15, 30, 60].map((late) => refundFor({ ...usual, late }));
  assert.deepEqual(amounts, [0, 5, 10, 20]);
});

test('a cancelled train is paid back when the passenger stayed at home', () => {
  assert.equal(refundFor({ ...usual, cancelled: true, travelled: false }), 20);
});

test('amounts below the minimum are zero', () => {
  assert.equal(refundFor({ ...usual, price: 3, late: 20 }), 0);
});

test('the report starts with the biggest total and the biggest refund', () => {
  const { lines, top } = report(journeys);
  assert.deepEqual(lines[0], { line: 'Hill', claims: 2, total: 43.8 });
  assert.equal(top[0].ticket, 'A1057');
});
