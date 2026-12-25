import { assert, checks, load } from '../check-kit.mjs';

const candle = { id: 'c1', name: 'Beeswax candle', cents: 1200 };
const holder = { id: 'h1', name: 'Brass holder', cents: 1995 };
const open = async (saved) => (await load('src/basket.mjs')).createBasket(saved);
const badge = async (saved) => (await load('src/badge.mjs')).badge(saved);
const totals = (goods, discount, delivery) => ({ goods, discount, delivery, total: goods - discount + delivery });

async function fiveCandles(code) {
  const basket = await open();
  basket.add(candle, 5);
  basket.useCode(code);
  return basket;
}

await checks({
  'one candle does not get ten euros off': async () => {
    const basket = await fiveCandles('SPEND50');
    basket.setCount('c1', 1);
    assert.deepEqual(basket.totals(), totals(1200, 0, 490));
    basket.setCount('c1', 0);
    assert.deepEqual(basket.totals(), totals(0, 0, 0));
  },
  'when the candles come back the code works again without typing it': async () => {
    const basket = await fiveCandles('SPEND50');
    basket.setCount('c1', 1);
    basket.totals();
    basket.add(candle, 4);
    assert.deepEqual(basket.totals(), totals(6000, 1000, 0));
  },
  'the code is still there after the basket was saved in between': async () => {
    const basket = await fiveCandles('SPEND50');
    basket.setCount('c1', 1);
    const later = await open(JSON.parse(JSON.stringify(basket.save())));
    assert.deepEqual(later.totals(), totals(1200, 0, 490));
    later.setCount('c1', 5);
    assert.deepEqual(later.totals(), totals(6000, 1000, 0));
  },
  'ten percent is always ten percent of what is in the basket now': async () => {
    const basket = await fiveCandles('TEN');
    basket.add(holder);
    assert.deepEqual(basket.totals(), totals(7995, 800, 0));
    basket.setCount('c1', 0);
    assert.deepEqual(basket.totals(), totals(1995, 200, 490));
  },
  'the little total on top of the page says the same as the basket': async () => {
    const basket = await fiveCandles('SPEND50');
    assert.deepEqual(await badge(basket.save()), { count: 5, total: 5000 });
    basket.setCount('c1', 1);
    assert.deepEqual(await badge(basket.save()), { count: 1, total: 1200 });
    assert.deepEqual(await badge(undefined), { count: 0, total: 0 });
  },
  'a basket that was saved with the wrong discount is put right': async () => {
    const old = { lines: [{ ...candle, count: 1 }], code: 'SPEND50', discount: 1000 };
    assert.deepEqual((await open(old)).totals(), totals(1200, 0, 490));
    assert.deepEqual(await badge(old), { count: 1, total: 1200 });
  },
  'a basket with a code that is gone opens and pays the full price': async () => {
    const old = { lines: [{ ...candle, count: 2 }], code: 'SUMMER', discount: 300 };
    const basket = await open(old);
    assert.deepEqual(basket.totals(), totals(2400, 0, 490));
    basket.add(candle);
    assert.deepEqual(basket.totals(), totals(3600, 0, 490));
    assert.deepEqual(await badge(old), { count: 2, total: 2400 });
  },
  'a code is still refused when it is typed too early': async () => {
    const basket = await open();
    basket.add(candle, 1);
    assert.throws(() => basket.useCode('SPEND50'), { code: 'NOT_YET' });
    basket.add(candle, 4);
    assert.deepEqual(basket.totals(), totals(6000, 0, 0));
  }
});
