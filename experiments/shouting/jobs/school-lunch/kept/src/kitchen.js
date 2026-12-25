import { menu } from './menu.js';
import { words } from './words.js';

export function kitchenList(orders) {
  if (!orders.length) return words.nothingToCook;
  return Object.keys(menu).flatMap((dish) => {
    const wanted = orders.filter((order) => order.dish === dish);
    if (!wanted.length) return [];
    const notes = wanted.filter((order) => order.note).map(words.cookNote);
    return [words.cookLine({ count: wanted.length, dish: menu[dish].name }), ...notes];
  }).join('\n');
}
