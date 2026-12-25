import { unpack } from './boxes.mjs';
import { createWaiting } from './waiting.mjs';

export function createStock({ shelf, boxes = {} }) {
  const left = new Map(Object.entries(shelf));
  const orders = new Map();
  const entries = [];
  const waiting = createWaiting();

  function fail(code, message) {
    throw Object.assign(new Error(message), { code });
  }

  const onShelf = (item) => left.get(item) ?? 0;

  function move(order, item, change, by) {
    left.set(item, onShelf(item) + change);
    entries.push({ order, item, change, by });
  }

  function find(order) {
    const held = orders.get(order) ?? fail('NO_SUCH_ORDER', `There is no order ${order}`);
    if (held.sent) fail('ALREADY_SENT', `Order ${order} has left the house`);
    return held;
  }

  /** What some lines need, once we know it is possible. `held` is what the order already has. */
  function plan(lines, held = new Map()) {
    for (const { item, count } of lines) {
      if (!Number.isInteger(count) || count < 1) fail('BAD_COUNT', `${count} of ${item} is not possible`);
    }
    const needed = unpack(lines, boxes);
    for (const [item, count] of needed) {
      if (count > onShelf(item) + (held.get(item) ?? 0)) fail('OUT_OF_STOCK', `There is not enough ${item}`);
    }
    return needed;
  }

  const copy = (lines) => lines.map((line) => ({ ...line }));

  return {
    onShelf,
    linesOf: (order) => orders.get(order)?.lines.map((line) => ({ ...line })) ?? [],
    book: () => entries.map((entry) => ({ ...entry })),
    whenBack: (item, tell) => waiting.add(item, tell),

    reserve(order, lines) {
      if (orders.has(order)) fail('ORDER_EXISTS', `There is already an order ${order}`);
      const needed = plan(lines);
      for (const [item, count] of needed) move(order, item, -count, 'reserve');
      orders.set(order, { lines: copy(lines), needed, sent: false });
    },

    /** Give an order other lines. What it already has set aside counts as available. */
    change(order, lines) {
      const held = find(order);
      const needed = plan(lines, held.needed);
      for (const item of new Set([...held.needed.keys(), ...needed.keys()])) {
        const change = (held.needed.get(item) ?? 0) - (needed.get(item) ?? 0);
        if (change !== 0) move(order, item, change, 'change');
      }
      held.lines = copy(lines);
      held.needed = needed;
      waiting.look(onShelf);
    },

    release(order) {
      for (const [item, count] of find(order).needed) move(order, item, count, 'release');
      orders.delete(order);
      waiting.look(onShelf);
    },

    send(order) {
      find(order).sent = true;
    }
  };
}
