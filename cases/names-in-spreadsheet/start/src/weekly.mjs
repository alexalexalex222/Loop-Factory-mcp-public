const HEADER = 'order,customer,item,quantity,total';

/** The weekly order export: one row per order line. */
export function exportWeek(orders) {
  let file = HEADER + '\r\n';
  for (const order of orders) {
    for (const line of order.lines) {
      file += [order.id, order.customer.name, line.item, line.quantity, line.total].join(',') + '\r\n';
    }
  }
  return file;
}
