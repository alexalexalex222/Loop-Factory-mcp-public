import { minutes } from './days.mjs';
import { hoursOn, isOpen } from './hours.mjs';

const LAST_ORDERS = 30;
const DAY = 24 * 60;

export function takesOrders(place, date, time) {
  if (!isOpen(place, date, time)) return false;
  let [opens, closes] = hoursOn(place, date).map(minutes);
  if (closes < opens) closes += DAY;
  return minutes(time) < closes - LAST_ORDERS;
}
