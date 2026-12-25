import { addDays, daysBetween, isOpen } from './days.js';

const PER_DAY = { book: 0.2, film: 1 };
const PART = { adult: 1, child: 0.5, senior: 0 };
const FREE_DAYS = 3;
const LOST_AFTER = 60;
const LOST_WORK = 5;
const MOST = 8;

export const isLost = (loan, today) => daysBetween(loan.due, today) > LOST_AFTER;

export function daysLate(loan, today) {
  let late = 0;
  for (let day = addDays(loan.due, 1); day <= today; day = addDays(day, 1)) {
    if (isOpen(day)) late += 1;
  }
  return late;
}

export function fineFor(loan, today) {
  if (isLost(loan, today)) return loan.price + LOST_WORK;
  const days = Math.max(0, daysLate(loan, today) - FREE_DAYS);
  const fine = days * PER_DAY[loan.kind] * PART[loan.reader];
  return Number(Math.min(fine, MOST, loan.price).toFixed(2));
}
