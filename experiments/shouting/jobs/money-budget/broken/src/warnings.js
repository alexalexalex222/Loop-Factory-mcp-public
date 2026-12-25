import { budget } from './budget.js';
import { month } from './month.js';

const ORDER = { red: 0, orange: 1, yellow: 2 };

export function warnings(payments, day) {
  const found = [];
  for (const row of month(payments)) {
    const { due } = budget.find((category) => category.name === row.name);
    if (row.left < 0) {
      found.push({ level: 'red', message: `You have spent £${(-row.left).toFixed(2)} too much on ${row.name}. Do not spend any more on it this month.`, category: row.name });
    } else if (due && due < day && row.spent === 0) {
      found.push({ level: 'red', message: `The bill for ${row.name} was due on day ${due} and has not been paid. Pay it as soon as possible.`, category: row.name });
    } else if (!due && row.share > 80 && day < 20) {
      found.push({ level: 'orange', message: `You have already spent ${row.share} percent of the money for ${row.name}. Try to spend less until the end of the month.`, category: row.name });
    }
  }
  const names = budget.map((category) => category.name);
  for (const payment of payments) {
    if (!names.includes(payment.category)) {
      found.push({ level: 'yellow', message: `The payment of £${payment.amount.toFixed(2)} is in the category ${payment.category}, which is not in the budget. Please add it.`, category: payment.category });
    }
  }
  return found.sort((a, b) => ORDER[a.level] - ORDER[b.level]);
}
