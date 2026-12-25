# Stock of the soap and candle shop

`createStock({ shelf, boxes })` knows what is on the shelf and which order has what set aside.

```js
const stock = createStock({
  shelf: { candle: 10, soap: 6, towel: 2 },
  boxes: { 'spa box': [{ item: 'soap', count: 2 }, { item: 'candle', count: 1 }] }
});
stock.reserve('A17', [{ item: 'spa box', count: 1 }, { item: 'towel', count: 1 }]);
```

- `reserve(order, lines)` sets things aside for a new order.
- `change(order, lines)` gives an order other lines instead of the ones it has.
- `release(order)` puts them back on the shelf and forgets the order.
- `send(order)` is called when the parcel leaves.
- `onShelf(item)` and `linesOf(order)`.
- `book()` is every movement so far.
- `whenBack(item, tell)` is for customers who want something that is sold out. `tell(item)` is called
  once, as soon as there is one on the shelf again.

The rules of the stock room are in [docs/stock-room.md](docs/stock-room.md). Run the tests with
`npm test`.
