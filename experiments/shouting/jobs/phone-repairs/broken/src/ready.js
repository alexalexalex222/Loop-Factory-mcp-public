import { isOpen } from './days.js';
import { hoursFor } from './faults.js';
import { queue } from './queue.js';

const HOURS_PER_DAY = 6;
const PART_DELAY = 3;

export function readyOn(ticket, tickets, today) {
  if (hoursFor(ticket.fault) === undefined) return null;
  let hours = 0;
  for (const other of queue(tickets)) {
    hours += hoursFor(other.fault) ?? 0;
    if (other.code === ticket.code) break;
  }
  let days = Math.ceil(hours / HOURS_PER_DAY) - 1;
  if (!ticket.inStock) days += PART_DELAY;
  return addWorkingDays(today, days);
}

function addWorkingDays(start, days) {
  const date = new Date(start);
  let remaining = days;
  while (remaining > 0 || !isOpen(date)) {
    if (isOpen(date)) remaining -= 1;
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return date.toISOString().slice(0, 10);
}
