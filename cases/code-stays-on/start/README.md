# Basket of the candle shop

- `createBasket(saved)` makes a basket, or opens one that was saved before.
  - `add(item, count)`, `setCount(id, count)` (0 takes it out)
  - `useCode(code)` for a discount code
  - `totals()` is `{ goods, discount, delivery, total }`
  - `save()` is what we keep in the browser
- `badge(saved)` is the little `{ count, total }` on top of every page. The basket itself is not
  loaded there, so it works from what was saved, and that can be weeks old. It has to say the same as
  the basket page would. The total is without delivery.

An item is `{ id, name, cents }`. All amounts are cents. The codes and their rules are in
[docs/codes.md](docs/codes.md). Run the tests with `npm test`.
