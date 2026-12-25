import test from 'node:test';
import assert from 'node:assert/strict';
import { createOrders } from '../src/orders.mjs';
import { createShelf } from '../src/shelf.mjs';

function shop() {
  const refunds = [];
  const bank = { async refund(paymentId, cents) { refunds.push({ paymentId, cents }); } };
  const shelf = createShelf({ rose: 20, tulip: 10 });
  return { refunds, shelf, orders: createOrders({ bank, shelf }) };
}

test('cancelling gives the money and the flowers back', async () => {
  const { orders, refunds, shelf } = shop();
  const { id } = orders.place([{ flower: 'rose', count: 12 }], { id: 'pay-1', cents: 3600 });
  assert.equal(shelf.count('rose'), 8);
  assert.equal((await orders.cancel(id)).status, 'cancelled');
  assert.deepEqual(refunds, [{ paymentId: 'pay-1', cents: 3600 }]);
  assert.equal(shelf.count('rose'), 20);
});

test('a broken rose is refunded and the order stays open', async () => {
  const { orders, refunds } = shop();
  const { id } = orders.place([{ flower: 'rose', count: 3 }], { id: 'pay-2', cents: 900 });
  assert.equal((await orders.refundPart(id, 300)).status, 'open');
  await orders.cancel(id);
  assert.deepEqual(refunds.map((refund) => refund.cents), [300, 600]);
});

test('flowers that were sent cannot be cancelled', async () => {
  const { orders, refunds } = shop();
  const { id } = orders.place([{ flower: 'rose', count: 3 }], { id: 'pay-3', cents: 900 });
  assert.equal(orders.send(id).status, 'sent');
  await assert.rejects(orders.cancel(id), { code: 'ALREADY_SENT' });
  assert.deepEqual(refunds, []);
});
