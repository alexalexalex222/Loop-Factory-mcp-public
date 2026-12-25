import test from 'node:test';
import assert from 'node:assert/strict';
import { exportCustomers } from '../src/customers.mjs';
import { exportWeek } from '../src/weekly.mjs';

test('customers come out one per row', () => {
  assert.equal(
    exportCustomers([{ id: 7, name: 'Noor', city: 'Leeds', note: 'vip', balance: 12.5 }]),
    'id,name,city,note,balance\r\n7,Noor,Leeds,vip,12.5\r\n'
  );
});

test('the week comes out one order line per row', () => {
  assert.equal(
    exportWeek([{ id: 'A1', customer: { name: 'Noor' }, lines: [{ item: 'Lamp', quantity: 2, total: 40 }] }]),
    'order,customer,item,quantity,total\r\nA1,Noor,Lamp,2,40\r\n'
  );
});
