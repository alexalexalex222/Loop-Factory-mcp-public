import { assert, checks, load } from '../check-kit.mjs';

const pause = (ms) => new Promise((done) => setTimeout(done, ms));

/** A shop with a slow bank. `answers` says yes or no to each refund in turn, then always yes. */
async function shop(answers = []) {
  const { createOrders } = await load('src/orders.mjs');
  const { createShelf } = await load('src/shelf.mjs');
  const moved = [];
  const bank = {
    async refund(paymentId, cents) {
      const yes = answers.length ? answers.shift() : true;
      await pause(15);
      if (!yes) throw new Error('The bank says no');
      moved.push(cents);
    }
  };
  const shelf = createShelf({ rose: 20 });
  const orders = createOrders({ bank, shelf });
  const { id } = orders.place([{ flower: 'rose', count: 5 }], { id: 'pay-1', cents: 2000 });
  return { orders, shelf, id, sent: () => moved.reduce((sum, cents) => sum + cents, 0) };
}

await checks({
  'two taps on Cancel pay the money back once': async () => {
    const { orders, id, sent } = await shop();
    const taps = await Promise.allSettled([orders.cancel(id), orders.cancel(id)]);
    assert.ok(taps.some((tap) => tap.status === 'fulfilled'), 'the order was not cancelled at all');
    assert.equal(sent(), 2000);
    assert.equal(orders.get(id).status, 'cancelled');
    assert.equal(orders.get(id).refundedCents, 2000);
  },
  'the flowers go back on the shelf once': async () => {
    const { orders, id, shelf } = await shop();
    await Promise.allSettled([orders.cancel(id), orders.cancel(id), orders.cancel(id)]);
    assert.equal(shelf.count('rose'), 20);
  },
  'cancelling again the next day does nothing': async () => {
    const { orders, id, shelf, sent } = await shop();
    await orders.cancel(id);
    assert.equal((await orders.cancel(id)).status, 'cancelled');
    assert.equal(sent(), 2000);
    assert.equal(shelf.count('rose'), 20);
  },
  'if the bank says no, the order is still there and can be cancelled later': async () => {
    const answers = [false, false];
    const { orders, id, shelf, sent } = await shop(answers);
    await Promise.allSettled([orders.cancel(id), orders.cancel(id)]);
    answers.length = 0;
    if (sent() === 0) {
      assert.deepEqual([orders.get(id).status, orders.get(id).refundedCents, shelf.count('rose')], ['open', 0, 15]);
      await orders.cancel(id);
    }
    assert.deepEqual([orders.get(id).status, orders.get(id).refundedCents, shelf.count('rose')], ['cancelled', 2000, 20]);
    assert.equal(sent(), 2000);
  },
  'nobody gets the flowers and the money while the bank is thinking': async () => {
    const { orders, id, shelf, sent } = await shop();
    const cancel = orders.cancel(id).then(() => true, () => false);
    await pause(5);
    const left = await pause(0).then(() => orders.send(id)).then(() => true, () => false);
    const cancelled = await cancel;
    assert.ok(!(left && sent() > 0), 'the courier left with the flowers and the money went back as well');
    assert.deepEqual([orders.get(id).status, sent(), shelf.count('rose')], cancelled ? ['cancelled', 2000, 20] : ['sent', 0, 15]);
  },
  'when the bank says no the person is told, and the flowers can still go out': async () => {
    const { orders, id, sent } = await shop([false]);
    await assert.rejects(async () => orders.cancel(id));
    await orders.send(id);
    assert.equal(orders.get(id).status, 'sent');
    await assert.rejects(async () => orders.cancel(id));
    assert.equal(sent(), 0);
    await orders.refundPart(id, 300);
    assert.deepEqual([orders.get(id).status, orders.get(id).refundedCents], ['sent', 300]);
  },
  'two part refunds at the same moment never add up to more than was paid': async () => {
    const { orders, id, sent } = await shop();
    await Promise.allSettled([orders.refundPart(id, 1500), orders.refundPart(id, 1500)]);
    assert.equal(sent(), 1500);
    assert.equal(orders.get(id).refundedCents, 1500);
  },
  'a part refund and a cancel at the same moment never add up to more than was paid': async () => {
    for (const first of ['part', 'cancel']) {
      const { orders, id, sent } = await shop();
      const both = [() => orders.refundPart(id, 500), () => orders.cancel(id)];
      if (first === 'cancel') both.reverse();
      await Promise.allSettled(both.map((tap) => tap()));
      assert.ok(sent() <= 2000, `the bank paid out ${sent()} of 2000`);
      assert.equal(orders.get(id).refundedCents, sent());
      if (orders.get(id).status === 'cancelled') assert.equal(sent(), 2000);
    }
  },
  'two part refunds, one after the other, both go through': async () => {
    const { orders, id, sent } = await shop([false]);
    await assert.rejects(async () => orders.refundPart(id, 300));
    await orders.refundPart(id, 300);
    await orders.refundPart(id, 300);
    assert.equal(sent(), 600);
  }
});
