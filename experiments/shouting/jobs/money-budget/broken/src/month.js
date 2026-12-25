import { budget } from './budget.js';

export function month(payments) {
  return budget
    .map((category) => {
      const spent = payments
        .filter((payment) => payment.category === category.name)
        .reduce((sum, payment) => sum + payment.amount, 0);
      return {
        name: category.name,
        limit: category.limit,
        spent,
        left: category.limit - spent,
        share: Math.round((spent / category.limit) * 100)
      };
    })
    .sort((a, b) => b.share - a.share);
}
