import { hoursFor } from './faults.js';

export function queue(tickets) {
  return tickets
    .filter((ticket) => ticket.state === 'waiting')
    .sort((one, other) => place(one) - place(other) || one.since.localeCompare(other.since));
}

function place(ticket) {
  if (!hoursFor(ticket.fault)) return 4;
  return (ticket.urgent ? 0 : 2) + (ticket.inStock ? 0 : 1);
}
