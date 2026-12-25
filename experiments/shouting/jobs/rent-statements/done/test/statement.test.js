import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pageFor } from '../src/page.js';
import { statementFor } from '../src/statement.js';
import { entries, tenants } from '../src/tenants.js';

const [ana, bo] = tenants;

test('a tenant who is up to date', () => {
  const { balance, note, rows } = statementFor(ana, entries['Ana Reyes'].slice(0, 2));
  assert.equal(balance, 0);
  assert.equal(rows.length, 2);
  assert.match(note, /nothing you have to do/);
});

test('a tenant who is behind', () => {
  const { balance, note, rows, totals } = statementFor(bo, entries['Bo Lund']);
  assert.equal(balance, 715);
  assert.deepEqual(rows[2], { balance: 15, charged: 15, day: '2026-04-09', paid: 0, what: 'Late charge' });
  assert.deepEqual(totals, { late: 15, payments: 700, rent: 1400, repairs: 0 });
  assert.match(note, /call us/);
});

test('a tenant who paid too much', () => {
  const { balance, note } = statementFor(ana, [{ amount: 100, day: '2026-04-02', kind: 'payment' }]);
  assert.equal(balance, -100);
  assert.match(note, /£100\.00 too much/);
});

test('the page has a table with every row', () => {
  const page = pageFor(statementFor(ana, entries['Ana Reyes']));
  assert.equal(page.match(/<tr>/g).length, 5);
  assert.match(page, /You owe £910\.00/);
});
