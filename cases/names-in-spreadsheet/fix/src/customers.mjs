import { row } from './row.mjs';

const COLUMNS = ['id', 'name', 'city', 'note', 'balance'];

/** The customer export: one row per customer. */
export function exportCustomers(customers) {
  return row(COLUMNS) + customers.map((customer) => row(COLUMNS.map((column) => customer[column]))).join('');
}
