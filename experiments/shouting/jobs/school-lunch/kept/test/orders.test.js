import { test } from 'node:test';
import assert from 'node:assert/strict';
import { billFor } from '../src/bill.js';
import { kitchenList } from '../src/kitchen.js';
import { readOrder } from '../src/orders.js';

const today = '2026-05-11';
const order = (day, child, group, dish, note = '') => ({ day, child, group, dish, note, problems: [] });

test('reads a good order', () => {
  assert.deepEqual(
    readOrder('2026-05-12; Ada Stone; 3B; pasta; no cheese', today),
    order('2026-05-12', 'Ada Stone', '3B', 'pasta', 'no cheese')
  );
});

const wrong = {
  'a missing group': '2026-05-12; Ada Stone; ; pasta;',
  'a day that is not real': '2026-02-31; Ada Stone; 3B; stew;',
  'a day that is over': '2026-05-08; Ada Stone; 3B; stew;',
  'a weekend': '2026-05-16; Ada Stone; 3B; stew;',
  'an order for today': '2026-05-11; Ada Stone; 3B; stew;',
  'an unknown group': '2026-05-12; Ada Stone; 7C; stew;',
  'a dish that is not on the menu': '2026-05-13; Ada Stone; 3B; pasta;'
};

for (const [name, line] of Object.entries(wrong)) {
  test(`finds ${name}`, () => {
    assert.equal(readOrder(line, today).problems.length, 1);
  });
}

test('the cook sees dishes, numbers and notes', () => {
  const list = kitchenList([order('2026-05-12', 'Ada Stone', '3B', 'pasta', 'no cheese'), order('2026-05-12', 'Bo Lund', '1A', 'pasta')]);
  assert.equal(list, '2 x Tomato pasta\n  Ada Stone (3B): no cheese');
  assert.match(kitchenList([]), /No lunches/);
});

test('the bill adds up the lunches of one child', () => {
  const orders = [order('2026-05-13', 'Ada Stone', '3B', 'pie'), order('2026-05-12', 'Ada Stone', '3B', 'pasta'), order('2026-05-12', 'Bo Lund', '1A', 'stew')];
  assert.match(billFor('Ada Stone', orders), /Total: 7\.00/);
  assert.match(billFor('Cy Marsh', orders), /nothing to pay/);
});
