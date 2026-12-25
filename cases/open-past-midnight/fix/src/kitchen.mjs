import { openNow } from './hours.mjs';

const LAST_ORDERS = 30;

export function takesOrders(place, date, time) {
  const opening = openNow(place, date, time);
  return opening !== null && opening.minutesLeft > LAST_ORDERS;
}
