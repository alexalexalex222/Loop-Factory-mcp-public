import test from 'node:test';
import assert from 'node:assert/strict';
import { createStock } from '../src/stock.mjs';

const shop = () => createStock({
  shelf: { candle: 10, soap: 6, towel: 2 },
  boxes: { 'spa box': [{ item: 'soap', count: 2 }, { item: 'candle', count: 1 }] }
});

test('a box is counted by what is in it', () => {
  const stock = shop();
  stock.reserve('A1', [{ item: 'spa box', count: 2 }, { item: 'candle', count: 3 }]);
  assert.deepEqual([stock.onShelf('candle'), stock.onShelf('soap')], [5, 2]);
  assert.deepEqual(stock.book(), [
    { order: 'A1', item: 'soap', change: -4, by: 'reserve' },
    { order: 'A1', item: 'candle', change: -5, by: 'reserve' }
  ]);
});

test('nothing moves when something is missing', () => {
  const stock = shop();
  assert.throws(() => stock.reserve('A1', [{ item: 'candle', count: 1 }, { item: 'towel', count: 3 }]), { code: 'OUT_OF_STOCK' });
  assert.equal(stock.onShelf('candle'), 10);
  assert.deepEqual(stock.book(), []);
});

test('a parcel that was sent cannot be released', () => {
  const stock = shop();
  stock.reserve('A1', [{ item: 'towel', count: 1 }]);
  stock.send('A1');
  assert.throws(() => stock.release('A1'), { code: 'ALREADY_SENT' });
  assert.equal(stock.onShelf('towel'), 1);
});

test('somebody who waits is told once', () => {
  const stock = shop();
  const told = [];
  stock.reserve('A1', [{ item: 'towel', count: 2 }]);
  stock.whenBack('towel', (item) => told.push(item));
  stock.release('A1');
  stock.reserve('A2', [{ item: 'towel', count: 2 }]);
  stock.release('A2');
  assert.deepEqual(told, ['towel']);
});
