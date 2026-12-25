import { daysBetween } from './days.js';
import { daysLate, fineFor } from './fines.js';

const openings = [
  (name) => `Dear ${name},\n\nWe think you forgot something. That happens to all of us.`,
  (name) => `Dear ${name},\n\nThis is our second letter. We still miss the items below.`,
  (name) => `${name},\n\nThis is our third and last letter. You can't borrow anything until this is settled.`
];
const endings = [
  'Just drop them off when you pass by, and pay at the desk.',
  'Please bring them back this week and pay at the desk.',
  'Bring everything back within 7 days and pay in full.'
];

function columns(rows) {
  const widths = rows[0].map((_, column) => Math.max(...rows.map((row) => row[column].length)));
  return rows.map((row) => row.map((cell, column) => cell.padEnd(widths[column])).join('  ').trimEnd());
}

export function letterFor(member, today) {
  const late = member.loans.filter((loan) => daysBetween(loan.due, today) > 0);
  if (!late.length) return '';
  const tone = Math.min(member.letters, openings.length - 1);
  const rows = late.map((loan) => [loan.title, String(daysLate(loan, today)), fineFor(loan, today).toFixed(2)]);
  const total = late.reduce((sum, loan) => sum + fineFor(loan, today), 0);
  return [
    openings[tone](member.name),
    columns([['Title', 'Days late', 'Fine'], ...rows]).join('\n'),
    `Total: ${total.toFixed(2)}`,
    endings[tone]
  ].join('\n\n');
}
