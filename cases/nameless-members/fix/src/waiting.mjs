import { readRows } from './rows.mjs';

/** Read the waiting list: who is waiting, and for how many plots. */
export function importWaiting(text) {
  return readRows(text).map((row) => ({ name: row.name, plots: Number(row.plots) }));
}
