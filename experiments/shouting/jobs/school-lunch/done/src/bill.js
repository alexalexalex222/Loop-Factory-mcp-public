import { menu } from './menu.js';
import { words } from './words.js';

const money = (amount) => amount.toFixed(2);

export function billFor(child, orders) {
  const lunches = orders.filter((order) => order.child === child).toSorted((a, b) => a.day.localeCompare(b.day));
  if (!lunches.length) return words.noLunches(child);
  const lines = lunches.map(({ day, dish }) => words.billLine({ day, dish: menu[dish].name, price: money(menu[dish].price) }));
  const total = lunches.reduce((sum, { dish }) => sum + menu[dish].price, 0);
  return [words.billTitle(child), ...lines, words.billTotal(money(total)), words.howToPay].join('\n');
}
