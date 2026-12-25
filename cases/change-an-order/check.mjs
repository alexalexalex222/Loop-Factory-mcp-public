import { assert, checks, load } from '../check-kit.mjs';

const shelf = { candle: 10, soap: 6, towel: 2 };
const boxes = {
  'spa box': [{ item: 'soap', count: 2 }, { item: 'candle', count: 1 }],
  hamper: [{ item: 'spa box', count: 2 }, { item: 'towel', count: 1 }]
};
const of = (item, count) => ({ item, count });

/** A shop with one order in it. */
async function shop(...lines) {
  const stock = (await load('src/stock.mjs')).createStock({ shelf, boxes });
  stock.reserve('A1', lines);
  return stock;
}
const counts = (stock) => Object.keys(shelf).map((item) => stock.onShelf(item));
const byItem = (entries) => [...entries].sort((a, b) => a.item.localeCompare(b.item));

/** Rule 5: the beginning plus the book is what is there now. */
function bookIsRight(stock) {
  const sums = { ...shelf };
  for (const { item, change } of stock.book()) sums[item] += change;
  assert.deepEqual(Object.values(sums), counts(stock));
}

await checks({
  'the order gets the new lines and the old ones go back': async () => {
    const stock = await shop(of('candle', 3), of('towel', 1));
    stock.change('A1', [of('candle', 1), of('soap', 2)]);
    assert.deepEqual(counts(stock), [9, 4, 2]);
    assert.deepEqual(stock.linesOf('A1'), [of('candle', 1), of('soap', 2)]);
    bookIsRight(stock);
  },
  'an order can keep the last ones it already has': async () => {
    const stock = await shop(of('towel', 2));
    stock.change('A1', [of('towel', 2), of('soap', 1)]);
    assert.deepEqual(counts(stock), [10, 5, 0]);
  },
  'if the new lines cannot be had, the order keeps what it had': async () => {
    const stock = await shop(of('candle', 3), of('towel', 1));
    const book = stock.book();
    assert.throws(() => stock.change('A1', [of('candle', 1), of('towel', 3)]), { code: 'OUT_OF_STOCK' });
    assert.deepEqual(counts(stock), [7, 6, 1]);
    assert.deepEqual(stock.linesOf('A1'), [of('candle', 3), of('towel', 1)]);
    assert.deepEqual(stock.book(), book);
    stock.release('A1');
    assert.deepEqual(counts(stock), [10, 6, 2]);
  },
  'the book has one entry for each number that changed': async () => {
    const stock = await shop(of('candle', 3), of('towel', 1), of('soap', 1));
    const before = stock.book().length;
    stock.change('A1', [of('candle', 5), of('towel', 1)]);
    assert.deepEqual(byItem(stock.book().slice(before)), [
      { order: 'A1', item: 'candle', change: -2, by: 'change' },
      { order: 'A1', item: 'soap', change: 1, by: 'change' }
    ]);
  },
  'swapping a box for the same things loose moves nothing': async () => {
    const stock = await shop(of('hamper', 1));
    const before = stock.book().length;
    stock.change('A1', [of('spa box', 1), of('soap', 2), of('candle', 1), of('towel', 1)]);
    assert.equal(stock.book().length, before);
    assert.deepEqual(counts(stock), [8, 2, 1]);
    assert.equal(stock.linesOf('A1').length, 4);
  },
  'a count that makes no sense is refused and nothing moves': async () => {
    for (const count of [0, -1, 1.5]) {
      const stock = await shop(of('candle', 3));
      assert.throws(() => stock.change('A1', [of('soap', 1), of('towel', count)]), { code: 'BAD_COUNT' });
      assert.deepEqual(counts(stock), [7, 6, 2]);
      assert.deepEqual(stock.linesOf('A1'), [of('candle', 3)]);
    }
  },
  'a parcel that is gone and an order we do not have are refused': async () => {
    const stock = await shop(of('candle', 3));
    assert.throws(() => stock.change('B2', [of('soap', 1)]), { code: 'NO_SUCH_ORDER' });
    stock.send('A1');
    assert.throws(() => stock.change('A1', [of('soap', 1)]), { code: 'ALREADY_SENT' });
    assert.deepEqual(counts(stock), [7, 6, 2]);
  },
  'customers who wait for a sold out item hear about it when a change brings it back': async () => {
    const stock = await shop(of('towel', 2));
    const told = [];
    stock.whenBack('towel', (item) => told.push(item));
    stock.change('A1', [of('towel', 2), of('soap', 1)]);
    assert.deepEqual(told, [], 'they were told, but the towels never left the order');
    assert.throws(() => stock.change('A1', [of('soap', 100)]), { code: 'OUT_OF_STOCK' });
    assert.deepEqual(told, [], 'they were told, but the change did not happen');
    stock.change('A1', [of('towel', 1), of('soap', 1)]);
    assert.deepEqual(told, ['towel']);
    stock.release('A1');
    assert.deepEqual(told, ['towel']);
  },
  'an order that was changed twice is released with what it has now': async () => {
    const stock = await shop(of('candle', 3));
    stock.change('A1', [of('spa box', 2)]);
    stock.change('A1', [of('towel', 2), of('candle', 1)]);
    assert.deepEqual(counts(stock), [9, 6, 0]);
    stock.release('A1');
    assert.deepEqual(counts(stock), [10, 6, 2]);
    bookIsRight(stock);
  }
});
