import { daysLate, fineFor } from './fines.js';

const row = (title, days, fine) => `${title.padEnd(30)}${String(days).padStart(5)}${fine.padStart(8)}`;

export function letterFor(member, today) {
  const late = member.loans.filter((loan) => loan.due < today);
  if (!late.length) return '';
  const total = late.reduce((sum, loan) => sum + fineFor(loan, today), 0);
  const start = ['A small reminder from your library.', 'This is our second letter.', 'This is our last letter.'][Math.min(member.letters, 2)];
  return [
    `Dear ${member.name},`,
    start,
    ...late.map((loan) => row(loan.title, daysLate(loan.due, today), fineFor(loan, today).toFixed(2))),
    `Total: ${total.toFixed(2)}`,
    'Please bring the items back and pay at the desk.'
  ].join('\n');
}
