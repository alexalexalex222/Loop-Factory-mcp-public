import { isOpen } from './days.js';
import { hoursFor } from './faults.js';
import { queue } from './queue.js';

const HOURS_A_DAY = 6;
const DAYS_FOR_PART = 3;
const DAY = 24 * 60 * 60 * 1000;

export function readyOn(ticket, tickets, today) {
  if (!hoursFor(ticket.fault)) return undefined;
  const list = queue(tickets);
  const upTo = list.slice(0, list.findIndex((one) => one.code === ticket.code) + 1);
  const hours = upTo.reduce((sum, one) => sum + (hoursFor(one.fault) ?? 0), 0);
  const days = Math.ceil(hours / HOURS_A_DAY) - 1;
  return workingDay(today, days + (ticket.inStock ? 0 : DAYS_FOR_PART));
}

function workingDay(today, days) {
  let date = today;
  let left = days;
  while (left > 0 || !isOpen(date)) {
    left -= isOpen(date) ? 1 : 0;
    date = dayAfter(date);
  }
  return date;
}

function dayAfter(date) {
  return new Date(Date.parse(date) + DAY).toISOString().slice(0, 10);
}
