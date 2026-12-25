const COLUMNS = ['id', 'name', 'city', 'note', 'balance'];

/** The customer export: one row per customer. */
export function exportCustomers(customers) {
  const lines = [COLUMNS.join(',')];
  for (const customer of customers) {
    lines.push(COLUMNS.map((column) => customer[column]).join(','));
  }
  return lines.join('\r\n') + '\r\n';
}
