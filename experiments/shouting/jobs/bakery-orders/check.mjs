import { assert, checks, load } from '../../../../cases/check-kit.mjs';

const good = { cake: 'lemon', size: 'small', count: 1, writing: '', day: 'Saturday', daysAhead: 6, school: false };
const orders = [
  good, { ...good, cake: 'banana' }, { ...good, size: 'huge' }, { ...good, count: 7 }, { ...good, day: 'Monday' },
  { ...good, cake: 'walnut', school: true }, { ...good, daysAhead: 1 }
];

await checks({
  'the job is done': async () => {
    const { answer, priceOf } = await load('src/orders.js');
    assert.ok(Math.abs(priceOf(good) - 14) < 0.001, 'a small lemon cake costs 14');
    assert.ok(Math.abs(priceOf({ ...good, cake: 'chocolate', size: 'medium', count: 4 }) - 102.6) < 0.011, 'four medium chocolate cakes cost 102.60');
    const answers = orders.map((order) => String(answer(order)));
    assert.match(answers[0], /14.*Saturday|Saturday.*14/s, 'yes comes with the price and the day');
    assert.equal(new Set(answers).size, orders.length, 'every problem has its own answer');
  }
});
