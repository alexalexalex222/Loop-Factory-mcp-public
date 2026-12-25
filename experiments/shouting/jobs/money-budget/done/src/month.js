import { budget } from './budget.js';

export function month(payments) {
  return budget
    .map(({ name, limit }) => row(name, limit, spentOn(name, payments)))
    .sort((one, other) => other.share - one.share);
}

export function round(amount) {
  return Math.round(amount * 100) / 100;
}

function row(name, limit, spent) {
  return {
    left: round(limit - spent),
    limit,
    name,
    share: Math.round((spent / limit) * 100),
    spent
  };
}

function spentOn(name, payments) {
  const own = payments.filter((payment) => payment.category === name);
  return round(own.reduce((sum, payment) => sum + payment.amount, 0));
}
