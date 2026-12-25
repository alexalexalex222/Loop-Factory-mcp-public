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

  return {
    onShelf,
    linesOf: (order) => orders.get(order)?.lines.map((line) => ({ ...line })) ?? [],
    book: () => entries.map((entry) => ({ ...entry })),
    whenBack: (item, tell) => waiting.add(item, tell),

    reserve(order, lines) {
      if (orders.has(order)) fail('ORDER_EXISTS', `There is already an order ${order}`);
      for (const { item, count } of lines) {
        if (!Number.isInteger(count) || count < 1) fail('BAD_COUNT', `${count} of ${item} is not possible`);
      }
      const needed = unpack(lines, boxes);
      for (const [item, count] of needed) {
        if (count > onShelf(item)) fail('OUT_OF_STOCK', `There is not enough ${item}`);
      }
      for (const [item, count] of needed) move(order, item, -count, 'reserve');
      orders.set(order, { lines: lines.map((line) => ({ ...line })), needed, sent: false });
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
