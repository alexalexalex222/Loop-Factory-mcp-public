import { cakes } from './cakes.js';
import { weBakeOn } from './week.js';

const SIZE_MULTIPLIERS = { small: 1, medium: 1.5, large: 2 };
const WRITING_PRICE = 4.5;
const MAX_CAKES = 6;

export function priceOf(order) {
  const base = cakes[order.cake].price * SIZE_MULTIPLIERS[order.size];
  const each = order.writing ? base + WRITING_PRICE : base;
  let total = each * order.count;
  if (order.count >= 3) total *= 0.9;
  return Math.round(total * 100) / 100;
}

export function answer(order) {
  const cake = cakes[order.cake];
  if (!cake) return `Sorry, we do not bake ${order.cake}. We have ${Object.keys(cakes).join(', ')}.`;
  if (!SIZE_MULTIPLIERS[order.size]) return `Sorry, we do not have the size ${order.size}. Please choose small, medium or large.`;
  if (order.count > MAX_CAKES) return `Sorry, we can bake at most ${MAX_CAKES} cakes for one order. Please order fewer cakes.`;
  if (!weBakeOn(order.day)) return `Sorry, we are closed on ${order.day}. Please choose another day.`;
  if (order.school && cake.nuts) return 'Sorry, this cake has nuts and we cannot make it for a school. Please choose lemon or chocolate.';
  const days = order.writing ? 5 : 2;
  if (order.daysAhead < days) return `Sorry, we need at least ${days} days for this order. Please choose a later day.`;
  return `Yes, your order will be ready on ${order.day}. The price is £${priceOf(order).toFixed(2)}.`;
}
