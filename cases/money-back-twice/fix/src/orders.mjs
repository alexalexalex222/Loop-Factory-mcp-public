/** The orders of one shop. */
export function createOrders({ bank, shelf }) {
  const orders = new Map();
  let nextId = 1;

  function fail(code, message) {
    throw Object.assign(new Error(message), { code });
  }

  function find(id) {
    return orders.get(id) ?? fail('NOT_FOUND', `No order ${id}`);
  }

  function show(order) {
    const { id, status, paidCents, refundedCents } = order;
    return { id, status, paidCents, refundedCents, lines: order.lines.map((line) => ({ ...line })) };
  }

  /** Money for one order moves one step at a time. The next step waits for the bank's answer. */
  function inTurn(order, work) {
    const turn = order.lastTurn.then(work);
    order.lastTurn = turn.catch(() => {});
    return turn;
  }

  return {
    place(lines, payment) {
      shelf.take(lines);
      const order = {
        id: nextId++,
        status: 'open',
        lines: lines.map((line) => ({ ...line })),
        paymentId: payment.id,
        paidCents: payment.cents,
        refundedCents: 0,
        lastTurn: Promise.resolve()
      };
      orders.set(order.id, order);
      return show(order);
    },

    send(id) {
      const order = find(id);
      if (order.status !== 'open') fail('NOT_OPEN', `Order ${id} is ${order.status}`);
      if (order.cancelling) fail('NOT_OPEN', `Order ${id} is being cancelled right now`);
      order.status = 'sent';
      return show(order);
    },

    async cancel(id) {
      const order = find(id);
      return inTurn(order, async () => {
        if (order.status === 'cancelled') return show(order);
        if (order.status === 'sent') fail('ALREADY_SENT', 'The flowers are on their way');
        const cents = order.paidCents - order.refundedCents;
        order.cancelling = true;
        try {
          if (cents > 0) await bank.refund(order.paymentId, cents);
        } finally {
          order.cancelling = false;
        }
        order.refundedCents += cents;
        order.status = 'cancelled';
        shelf.putBack(order.lines);
        return show(order);
      });
    },

    async refundPart(id, cents) {
      const order = find(id);
      if (!Number.isInteger(cents) || cents <= 0) fail('BAD_AMOUNT', 'Not an amount we can refund');
      return inTurn(order, async () => {
        if (cents > order.paidCents - order.refundedCents) fail('TOO_MUCH', 'That is more than is left to refund');
        await bank.refund(order.paymentId, cents);
        order.refundedCents += cents;
        return show(order);
      });
    },

    get: (id) => show(find(id))
  };
}
