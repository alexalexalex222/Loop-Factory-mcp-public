import { discountFor } from './codes.mjs';

/** The little basket on top of every page. */
export function badge(saved) {
  if (!saved) return { count: 0, total: 0 };
  let count = 0;
  let goods = 0;
  for (const line of saved.lines) {
    count += line.count;
    goods += line.count * line.cents;
  }
  return { count, total: goods - discountFor(saved.code, goods) };
}
