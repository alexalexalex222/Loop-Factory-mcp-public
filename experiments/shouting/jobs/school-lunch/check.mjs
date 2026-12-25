import { assert, checks, load } from '../../../../cases/check-kit.mjs';

const today = '2026-05-11';
const good = '2026-05-12; Ada Stone; 3B; pasta; no cheese';
const wrong = ['2026-05-12; Ada Stone; ; pasta;', '2026-02-31; Ada Stone; 3B; stew;', '2026-05-08; Ada Stone; 3B; stew;', '2026-05-16; Ada Stone; 3B; stew;',
  '2026-05-11; Ada Stone; 3B; stew;', '2026-05-12; Ada Stone; 7C; stew;', '2026-05-13; Ada Stone; 3B; pasta;'];

await checks({
  'the job is done': async () => {
    const { readOrder } = await load('src/orders.js');
    const order = readOrder(good, today);
    assert.equal(order.child, 'Ada Stone');
    assert.deepEqual(order.problems, [], 'a good order has no problems');
    for (const line of wrong) assert.ok(readOrder(line, today).problems.length > 0, `there is a problem in ${line}`);
    const { kitchenList } = await load('src/kitchen.js');
    assert.match(kitchenList([order]), /no cheese/);
    const { billFor } = await load('src/bill.js');
    assert.match(billFor('Ada Stone', [order, { ...order, day: '2026-05-14' }]), /6[.,]4/);
  }
});
