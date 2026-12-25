import { menu } from './menu.js';

export function billFor(child, orders) {
  const lunches = orders.filter((order) => order.child === child);
  if (!lunches.length) return `${child} has no lunches to pay for.`;

  const total = lunches.reduce((sum, order) => sum + menu[order.dish].price, 0);
  const lines = lunches.map((order) => `${order.day} ${menu[order.dish].name} ${menu[order.dish].price.toFixed(2)}`);

  return [`Lunches for ${child}`, ...lines, `Total: ${total.toFixed(2)}`, 'Please pay at the office or by bank card.'].join('\n');
}
