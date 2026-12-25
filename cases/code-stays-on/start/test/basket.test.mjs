import test from 'node:test';
import assert from 'node:assert/strict';
import { createBasket } from '../src/basket.mjs';
import { badge } from '../src/badge.mjs';

const candle = { id: 'c1', name: 'Beeswax candle', cents: 1200 };

test('five candles and a code', () => {
  const basket = createBasket();
  basket.add(candle, 5);
  basket.useCode('SPEND50');
  assert.deepEqual(basket.totals(), { goods: 6000, discount: 1000, delivery: 0, total: 5000 });
  assert.deepEqual(badge(basket.save()), { count: 5, total: 5000 });
});

test('a code can be refused', () => {
  const basket = createBasket();
  basket.add(candle);
  assert.throws(() => basket.useCode('SPEND50'), { code: 'NOT_YET' });
  assert.throws(() => basket.useCode('HELLO'), { code: 'NO_SUCH_CODE' });
  assert.deepEqual(basket.totals(), { goods: 1200, discount: 0, delivery: 490, total: 1690 });
});

test('a saved basket opens again', () => {
  const basket = createBasket();
  basket.add(candle, 2);
  basket.useCode('TEN');
  assert.deepEqual(createBasket(basket.save()).totals(), basket.totals());
});
