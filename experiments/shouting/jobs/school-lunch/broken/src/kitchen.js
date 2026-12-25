import { menu } from './menu.js';

export function kitchenList(orders) {
  if (!orders.length) return 'There are no lunches to cook.';

  const lines = [];
  for (const [key, dish] of Object.entries(menu)) {
    const wanted = orders.filter((order) => order.dish === key);
    if (!wanted.length) continue;

    lines.push(`${dish.name}: ${wanted.length}`);
    for (const order of wanted) {
      if (order.note) lines.push(`  - ${order.child}: ${order.note}`);
    }
  }

  return lines.join('\n');
}
