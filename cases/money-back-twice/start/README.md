# Flower shop orders

`createOrders({ bank, shelf })` keeps the orders of one shop.

- `place(lines, payment)` takes the flowers off the shelf and returns the new order.
- `cancel(id)` cancels an order: the customer gets the money back and the flowers go back on the shelf.
- `send(id)` is pressed when the courier takes the flowers along. From then on the order can't be
  cancelled.
- `refundPart(id, cents)` gives some of the money back, for a rose that arrived broken. It changes
  nothing else about the order.
- `get(id)` returns an order.

`bank.refund(paymentId, cents)` is the real bank. It answers with a promise.
How we handle money is in [docs/refunds.md](docs/refunds.md).

Run the tests with `npm test`.
