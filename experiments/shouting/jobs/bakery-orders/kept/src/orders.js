import { cakes } from './cakes.js';
import { weBakeOn } from './week.js';

const SIZES = { small: 1, medium: 1.5, large: 2 };
const WRITING_PRICE = 4.5;
const OFFER_FROM = 3;
const OFFER_PRICE = 0.9;
const MOST_CAKES = 6;
const DAYS_FOR_ANY = 2;
const DAYS_FOR_WRITING = 5;
const PENCE = 100;
const PENCE_DIGITS = 2;

export function priceOf(order) {
  const writing = order.writing ? WRITING_PRICE : 0;
  const each = cakes[order.cake].price * SIZES[order.size] + writing;
  const offer = order.count >= OFFER_FROM ? OFFER_PRICE : 1;
  return Math.round(each * order.count * offer * PENCE) / PENCE;
}

export function answer(order) {
  return problem(order) || `Yes. £${priceOf(order).toFixed(PENCE_DIGITS)}, ready on ${order.day}.`;
}

function problem(order) {
  const cake = cakes[order.cake];
  const days = order.writing ? DAYS_FOR_WRITING : DAYS_FOR_ANY;
  if (!cake) return `We do not bake ${order.cake}. Try lemon.`;
  if (!SIZES[order.size]) return 'Our sizes are small, medium and large.';
  if (order.count > MOST_CAKES) return `Only ${MOST_CAKES} cakes an order. Please order fewer.`;
  if (!weBakeOn(order.day)) return `We are closed on ${order.day}. Try another day.`;
  if (order.school && cake.nuts) return 'No nuts for schools. Try lemon or chocolate.';
  if (order.daysAhead < days) return `We need ${days} days. Pick a later day.`;
  return '';
}
