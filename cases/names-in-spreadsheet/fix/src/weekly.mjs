import { row } from './row.mjs';

const COLUMNS = ['order', 'customer', 'item', 'quantity', 'total'];

/** The weekly order export: one row per order line. */
export function exportWeek(orders) {
  let file = row(COLUMNS);
  for (const order of orders) {
    for (const line of order.lines) {
      file += row([order.id, order.customer.name, line.item, line.quantity, line.total]);
    }
  }
  return file;
}
