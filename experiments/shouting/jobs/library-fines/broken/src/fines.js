import { addDays, daysBetween, isOpen } from './days.js';

export function daysLate(due, today) {
  let late = 0;
  for (let day = addDays(due, 1); day <= today; day = addDays(day, 1)) {
    if (isOpen(day)) late += 1;
  }
  return late;
}

function amount(days, rate, price, reader) {
  const full = Math.max(0, days - 3) * rate;
  const part = reader === 'child' ? full / 2 : reader === 'senior' ? 0 : full;
  return Math.min(part, 8, price);
}

export function fineFor(loan, today) {
  if (daysBetween(loan.due, today) > 60) return loan.price + 5;
  return amount(daysLate(loan.due, today), loan.kind === 'film' ? 1 : 0.2, loan.price, loan.reader);
}
