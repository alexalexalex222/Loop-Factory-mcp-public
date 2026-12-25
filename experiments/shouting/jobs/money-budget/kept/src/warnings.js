import { budget } from './budget.js';
import { month } from './month.js';

const NEARLY = 80;
const LATE_IN_MONTH = 20;

export function warnings(payments, day) {
  const rows = month(payments);
  return [
    ...rows.filter((row) => row.left < 0).map(over),
    ...rows.filter((row) => row.spent === 0 && dueDay(row.name) < day).map(unpaid),
    ...rows.filter((row) => day < LATE_IN_MONTH && row.left >= 0 && row.share > NEARLY && !dueDay(row.name)).map(nearly),
    ...payments.filter((payment) => !known(payment.category)).map(unknown)
  ];
}

function over({ name, left }) {
  return warning('red', name, `${name} is ${pounds(-left)} over. Stop spending there.`);
}

function unpaid({ name, limit }) {
  return warning('red', name, `${name} is late. Pay ${pounds(limit)} today.`);
}

function nearly({ name, left }) {
  return warning('orange', name, `Only ${pounds(left)} left for ${name}. Go slowly.`);
}

function unknown({ amount, category }) {
  return warning('yellow', category, `${pounds(amount)} for ${category}? Add it to the budget.`);
}

function warning(level, category, message) {
  return { category, level, message };
}

function known(name) {
  return budget.some((category) => category.name === name);
}

function dueDay(name) {
  return budget.find((category) => category.name === name).due;
}

function pounds(amount) {
  return `£${amount.toFixed(2)}`;
}
