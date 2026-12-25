import test from 'node:test';
import assert from 'node:assert/strict';
import { itemsTotal } from '../src/bill.mjs';
import { balances } from '../src/balances.mjs';

test('adds up the items', () => {
  assert.equal(itemsTotal({ items: [{ name: 'Tea', cents: 250 }, { name: 'Cake', cents: 420 }] }), 670);
});

test('two evenings, paid by two people', () => {
  assert.deepEqual(balances([
    { bill: { items: [{ name: 'Taxi', cents: 1000 }] }, people: ['ana', 'ben', 'cem'], paidBy: 'ana' },
    { bill: { items: [{ name: 'Popcorn', cents: 600 }] }, people: ['ana', 'ben'], paidBy: 'ben' }
  ]), { ana: 366, ben: -33, cem: -333 });
});
